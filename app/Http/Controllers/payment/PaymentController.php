<?php

namespace App\Http\Controllers\payment;

use App\Http\Controllers\Controller;
use App\Models\Classe;
use App\Models\Payment;
use App\Models\Secretary;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Session;

class PaymentController extends Controller
{

//-----------------------------------------------------------------------------------------------
// HISTORY HELPERS
//-----------------------------------------------------------------------------------------------

/**
 * Insert one row in `histories` for the connected secretary.
 * - Admins / teachers have no row in `secretaries`, so nothing is logged for them
 *   (histories.secretary_id has a foreign key on secretaries.id).
 * - A failure here never breaks the main action.
 */
private function logHistory(string $name): void
{
    try {
        $secretaryId = DB::table('secretaries')
            ->where('user_id', Session::get('user_id'))
            ->value('id');

        if (!$secretaryId) {
            return;
        }

        DB::table('histories')->insert([
            'name'         => $name,
            'secretary_id' => $secretaryId,
            'created_at'   => now(),
            'updated_at'   => now(),
        ]);
    } catch (\Throwable $e) {
        Log::error('History log failed: ' . $e->getMessage());
    }
}

/** "Lastname Name (#id)" used inside history messages. */
private function studentLabel($studentId): string
{
    $s = DB::table('students')->where('id', $studentId)->first();

    return $s
        ? trim($s->name . ' ' . $s->lastname) . ' (#' . $studentId . ')'
        : 'étudiant #' . $studentId;
}

/** "Maths - 3eme (classe #5)" used inside history messages. */
private function classLabel($classId): string
{
    $c = DB::table('classes')
        ->join('matieres', 'classes.matiere_id', '=', 'matieres.id')
        ->join('niveaux', 'classes.niveau_id', '=', 'niveaux.id')
        ->where('classes.id', $classId)
        ->select('matieres.name as matiere', 'niveaux.name as niveau')
        ->first();

    return $c
        ? $c->matiere . ' - ' . $c->niveau . ' (classe #' . $classId . ')'
        : 'classe #' . $classId;
}

//-----------------------------------------------------------------------------------------------
// LOCKED MONTHS HELPERS
//-----------------------------------------------------------------------------------------------

/** Cached for the duration of the request (one DB lookup at most). */
private ?array $lockedMonthsCache = null;

/**
 * Months (1-12) that the connected secretary is NOT allowed to touch.
 * - Admins / teachers have no row in `secretaries`  -> nothing is locked.
 * - A secretary who is not restricted                -> nothing is locked.
 */
private function currentLockedMonths(): array
{
    if ($this->lockedMonthsCache !== null) {
        return $this->lockedMonthsCache;
    }

    $secretary = Secretary::where('user_id', Session::get('user_id'))->first();

    if (!$secretary || !$secretary->restricted) {
        return $this->lockedMonthsCache = [];
    }

    return $this->lockedMonthsCache = collect($secretary->lockedMonths())
        ->map(fn ($m) => (int) $m)
        ->values()
        ->all();
}

/** Which of the given months are locked for the connected secretary. */
private function lockedMonthsAmong(array $months): array
{
    return array_values(array_intersect(
        array_map('intval', $months),
        $this->currentLockedMonths()
    ));
}

/**
 * Returns a 403 response if at least one of the given months is locked,
 * otherwise null. Usage:
 *
 *   if ($response = $this->lockedMonthsResponse($months)) {
 *       return $response;
 *   }
 */
private function lockedMonthsResponse(array $months)
{
    $blocked = $this->lockedMonthsAmong($months);

    if (empty($blocked)) {
        return null;
    }

    return response()->json([
        'message'       => 'This action touches months that are locked for your account.',
        'locked_months' => $blocked,
        'type'          => 'btn btn-danger',
    ], 403);
}

//-----------------------------------------------------------------------------------------------

public function getClasses()
{
    $classes = DB::table('classes')
        ->join('niveaux', 'classes.niveau_id', '=', 'niveaux.id')
        ->join('matieres', 'classes.matiere_id', '=', 'matieres.id')
        ->select(
            'niveaux.id as niveau_id',
            'niveaux.name as niveau_name',
            'matieres.id as matiere_id',
            'matieres.name as matiere_name',
            'classes.id as class_id',
            'classes.price as matiere_price',
        )
        ->get();

    $grouped = collect($classes)
        ->groupBy('niveau_id')
        ->map(function ($values) {
            return [
                //keys       =>    values
                'niveau_id' => $values->first()->niveau_id,
                'niveau_name' => $values->first()->niveau_name,
                'matieres' => $values->map(function ($class) {
                    return [
                        'matiere_id' => $class->matiere_id,
                        'matiere_name' => $class->matiere_name,
                        'matiere_price' => $class->matiere_price,
                        'class_id' => $class->class_id,
                    ];
                })->toArray(),
            ];
        })
        ->values()
        ->toArray();

    return response()->json([
        'classes' => $grouped
    ]);
}

//----------------------------------------------------------------------------------------------


public function delete($Id){
    $student = Student::find($Id);

    if (!$student) {
        return response()->json([
            'message' => 'Student not found',
            'type' => 'btn btn-danger',
        ], 404);
    }

    // A restricted secretary cannot delete a student who has payments
    // in one of her locked months (deleting would erase them).
    $studentMonths = Payment::where('student_id', $Id)->pluck('month')->unique()->all();

    if ($response = $this->lockedMonthsResponse($studentMonths)) {
        return $response;
    }

    // Build the label BEFORE deleting, afterwards the row no longer exists
    $label = trim($student->name . ' ' . $student->lastname) . ' (#' . $student->id . ')';

    $student->delete();

    $this->logHistory("Étudiant supprimé : $label");
}




//-----------------------------------------------------------------------------------------------


private function findPossibleDuplicate(Request $request)
{
    $name = trim($request->name ?? '');
    $lastname = trim($request->lastname ?? '');

    if ($name === '' || $lastname === '') {
        return null;
    }

    $students = DB::table('etudiants')->get();

    foreach ($students as $student) {

        $existingName = $this->normalizeName($student->name);
        $existingLastname = $this->normalizeName($student->lastname);

        $newName = $this->normalizeName($name);
        $newLastname = $this->normalizeName($lastname);

        similar_text($newName, $existingName, $nameSimilarity);
        similar_text($newLastname, $existingLastname, $lastnameSimilarity);

        // Both first name AND last name must be similar
        if ($nameSimilarity >= 85 && $lastnameSimilarity >= 75) {
            return $student;
        }
    }

    return null;
}

private function normalizeName($value)
{
    $value = mb_strtolower(trim($value));

    // Remove spaces
    $value = preg_replace('/\s+/', '', $value);

    // Normalize common variations
    $value = str_replace(
        ['é', 'è', 'ê', 'ë'],
        'e',
        $value
    );

    return $value;
}

//-----------------------------------------------------------------------------------------------





public function store(Request $request)
{
    $request->validate([
        'name' => 'required',
        'lastName' => 'required',
        'parentName' => 'required',
        'studentPhone' => 'required',
        'parentPhone' => 'nullable',
        'niveau' => 'required',
        'classe' => 'required|array',
        'groupe' => 'nullable',
        'date' => 'required|date',
        'state' => 'required|in:paye,impaye',
        'force_create' => 'nullable|boolean',
    ]);

    $date = Carbon::parse($request->date);

    $day = $date->day;

    // Month in which the student starts
    $registrationMonth = $date->month;

    /*
     * School year:
     * September -> October -> November -> December
     * -> January -> February -> March -> April -> May -> June
     */
    $schoolyearmonths = [9, 10, 11, 12, 1, 2, 3, 4, 5, 6];

    /*
     * Find the position of the registration month.
     *
     * Example:
     * November = index 2
     *
     * Therefore we only create:
     * November -> December -> January -> ... -> June
     */
    $startIndex = array_search($registrationMonth, $schoolyearmonths);

    // If the date is July or August, there is no payment month
    // in the current school year.
    // (Checked BEFORE creating anything, so no orphan student is left behind.)
    if ($startIndex === false) {
        return response()->json([
            'message' => 'Registration date must be between September and June.',
            'type' => 'btn btn-danger',
        ], 422);
    }

    // Only months from the registration month onward
    $monthsToCreate = array_slice(
        $schoolyearmonths,
        $startIndex
    );

    /*
     * LOCKED MONTHS
     * A restricted secretary cannot register a student in a locked month.
     * Every month we are about to create is checked.
     */
    if ($response = $this->lockedMonthsResponse($monthsToCreate)) {
        return $response;
    }

    if (!$request->boolean('force_create')) {

        $duplicate = $this->findPossibleDuplicate($request);

        if ($duplicate) {

            return response()->json([
                'duplicate' => true,

                'message' =>
                    'A possible duplicate student was found.',

                'existing_student' => $duplicate,

            ], 409);
        }
    }

    $student = Student::create([
        'name' => $request->name,
        'lastname' => $request->lastName,
        'parentname' => $request->parentName,
        'studentphone' => $request->studentPhone,
        'parentphone' => $request->parentPhone,
    ]);

    $reductions = $request->reduction ?? [];

    $payment = null;

    foreach ($request->classe as $classId) {

        $class = Classe::findOrFail($classId);

        $finalPrice = $reductions[$class->matiere_id] ?? $class->price;

        $reduction = $finalPrice < $class->price ? 1 : 0;

        foreach ($monthsToCreate as $monthnumber) {

            /*
             * Only the registration month can be paid
             * when the student is created.
             *
             * All future months remain unpaid.
             */
            $status = (
                $request->state === 'paye' &&
                $monthnumber === $registrationMonth
            )
                ? 'paye'
                : 'impaye';

            $payment = Payment::create([
                'student_id' => $student->id,
                'matiere_id' => $class->matiere_id,
                'niveau_id' => $class->niveau_id,
                'class_id' => $classId,
                'groupe' => $request->groupe,
                'price' => $finalPrice,
                'reduction' => $reduction,
                'date' => $request->date,
                'month' => $monthnumber,
                'day' => $day,
                'status' => $status,
            ]);
        }
    }

    if ($payment) {
        $this->logHistory(
            'Étudiant inscrit : ' . $this->studentLabel($student->id)
            . ' | ' . count($request->classe) . ' classe(s)'
            . ' | à partir du mois ' . $registrationMonth
            . ' | premier mois ' . ($request->state === 'paye' ? 'payé' : 'impayé')
        );

        return response()->json([
            'message' => 'Student inserted successfully!',
            'type' => 'btn btn-success',
        ]);
    }

    return response()->json([
        'message' => 'Failed to insert student!',
        'type' => 'btn btn-danger',
    ]);
}




//-----------------------------------------------------------------------------------------------






    public function getStudents(){
        $students = DB::table('students')
            ->join('payments', 'students.id', '=', 'payments.student_id')
            ->join('classes', 'payments.class_id', '=', 'classes.id')
            ->join('matieres', 'classes.matiere_id', '=', 'matieres.id')
            ->join('niveaux', 'classes.niveau_id', '=', 'niveaux.id')

            ->select(
                'students.id as student_id',
                'students.name',
                'students.lastname',
                'students.parentname',
                'students.studentphone',
                'students.parentphone',
                'students.image',
            
                'payments.id as payment_id',
                'payments.price as payment_price',
                'payments.status as payment_state',
                'payments.month as payment_month',
                'payments.day as payment_day',
                'payments.date as payment_date',
                'payments.groupe as groupe',
            
                'classes.id as class_id',

                'matieres.id as matiere_id',
                'matieres.name as matiere_name',

                'niveaux.id as niveau_id',
                'niveaux.name as niveau_name',
            )
            ->get();

       $grouped = $students
        ->groupBy('student_id')
        ->map(function ($values) {
            return [
                'student_id' => $values->first()->student_id,
                'student_name' => $values->first()->name,
                'student_lastname' => $values->first()->lastname,
                'payment_date' => $values->first()->payment_date,
                'groupe' => $values->first()->groupe,
                'parent_name' => $values->first()->parentname,
                'parent_phone' => $values->first()->parentphone,
                'student_phone' => $values->first()->studentphone,
                'student_image' => $values->first()->image,
            
                'payments' => $values->groupBy('class_id')->map(function ($row) {
                    return [
                        'payment_id' =>    $row->first()->payment_id,
                        'class_id'   =>    $row->first()->class_id,
                        'class_name' =>    $row->first()->matiere_name,
                        'class_niveau' =>  $row->first()->niveau_name,
                        'payment_state' => $row->first()->payment_state,
                        'payment_price' => $row->first()->payment_price,
                        'months' => $row->map(function($m){
                            return[
                                'payment_id'=>$m->payment_id,
                                'month'=>$m->payment_month,
                                'day'=>$m->payment_day,
                                'status'=>$m->payment_state,
                                'payment_price'=>$m->payment_price,
                            ];
                        })->values(),
                    ];
                })->values()
            ];
        })
        ->values();

        return response()->json([
            'students'=>$grouped,
        ]);
    }
    

//----------------------------------------------------------------------------------------------=








public function getStudent($id)
{
    $students = $this->getStudents()->original['students']; 
    $student = collect($students)->firstWhere('student_id', $id);

    if (!$student) {
        return response()->json([
            'student' => null,
            'message' => 'No student found for id: ' . $id
        ], 404);
    }

    return response()->json([
        'student' => $student
    ]);
}



//-----------------------------------------------------------------------------------------------





    public function setPayment(Request $request)
{
    $paymentId = (int) $request->paymentId;
    $classId   = (int) $request->classId;
    $studentId = (int) $request->studentId;   
    $month     = (int) $request->month;

    $schoolMonths = [9,10,11,12,1,2,3,4,5,6];

    /*
     * LOCKED MONTHS
     * Toggling only changes the clicked month. Reactivating a canceled class
     * also changes the FOLLOWING months, but those come later in the school
     * year, so they cannot be locked if the clicked month is not.
     */
    if ($response = $this->lockedMonthsResponse([$month])) {
        return $response;
    }

    $current = Payment::where('id', $paymentId)
        ->where('class_id', $classId)
        ->where('student_id', $studentId)
        ->where('month', $month)
        ->firstOrFail();

    $clickedIndex = array_search($month, $schoolMonths, true);

    if ($current->status === 'paye') {
        $current->status = 'impaye';
        $current->save();

        $this->logHistory(
            "Paiement annulé (marqué impayé) : mois $month | "
            . $this->studentLabel($studentId) . ' | ' . $this->classLabel($classId)
        );

        return response()->json([
            'success' => true,
            'clicked_month' => $month,
            'status' => 'impaye',
            'updated' => [
                ['payment_id' => $current->id, 'status' => 'impaye']
            ]
        ]);
    }

        if ($current->status === 'impaye') {
        $current->status = 'paye';
        $current->save();

        $this->logHistory(
            "Paiement encaissé (marqué payé) : mois $month | "
            . $this->studentLabel($studentId) . ' | ' . $this->classLabel($classId)
            . ' | ' . $current->price . ' DH'
        );

        return response()->json([
            'success' => true,
            'clicked_month' => $month,
            'status' => 'paye',
            'updated' => [
                ['payment_id' => $current->id, 'status' => 'paye']
            ]
        ]);
    }


    $updated = [];

    foreach ($schoolMonths as $index => $m) {

        $p = Payment::where('student_id', $studentId)
            ->where('class_id', $classId)
            ->where('month', $m)
            ->first();

        if (!$p) continue;

        if($p->status==='canceled'){
            if ($index === $clickedIndex) {
                $p->status = 'paye';
                $p->save();
                $updated[] = ['payment_id' => $p->id, 'status' => 'paye'];
            }
            elseif ($index > $clickedIndex) {
                $p->status = 'impaye';
                $p->save();
                $updated[] = ['payment_id' => $p->id, 'status' => 'impaye'];
            }
        }
    }

    $this->logHistory(
        "Réactivation d'une classe annulée : à partir du mois $month | "
        . $this->studentLabel($studentId) . ' | ' . $this->classLabel($classId)
        . ' | ' . count($updated) . ' paiement(s) modifié(s)'
    );

    return response()->json([
        'success' => true,
        'clicked_month' => $month,
        'status' => 'paye',
        'updated' => $updated
    ]);
}





//-----------------------------------------------------------------------------------------------






    
public function setPaymentToCanceled(Request $request){
    $studentId = (int) $request->studentId; 
    $classId   = (int) $request->classId;
    $month     = (int) $request->month;

    $schoolMonths = [9,10,11,12,1,2,3,4,5,6];

    $cancelIndex = array_search($month, $schoolMonths, true);
    if ($cancelIndex === false) {
        return response()->json(['status' => 'invalid_month'], 422);
    }

    $monthsToCancel = array_slice($schoolMonths, $cancelIndex);

    // LOCKED MONTHS: every month that will be canceled is checked
    if ($response = $this->lockedMonthsResponse($monthsToCancel)) {
        return $response;
    }

    $affected = Payment::where('student_id', $studentId)
        ->where('class_id', $classId)
        ->whereIn('month', $monthsToCancel)
        ->get(['id']);

    if ($affected->isEmpty()) {
        return response()->json(['status' => 'not_found'], 404);
    }

    Payment::whereIn('id', $affected->pluck('id'))
        ->update(['status' => 'canceled']);

    $updated = $affected->map(fn($p) => [
        'payment_id' => $p->id,
        'status'     => 'canceled'
    ])->values();

    $this->logHistory(
        "Classe annulée à partir du mois $month : "
        . $this->studentLabel($studentId) . ' | ' . $this->classLabel($classId)
        . ' | ' . $affected->count() . ' paiement(s) annulé(s)'
    );

    return response()->json([
        'status'  => 'canceled',
        'updated' => $updated
    ]);
}






//-----------------------------------------------------------------------------------------------











public function setPaymentToCanceledAll(Request $request){
    $studentId = (int) $request->studentId; 
    $month     = (int) $request->month;

    $schoolMonths = [9,10,11,12,1,2,3,4,5,6];
    
    $cancelIndex = array_search($month, $schoolMonths, true);

    // Without this guard an invalid month made array_slice() start at index 0
    // and canceled the whole school year.
    if ($cancelIndex === false) {
        return response()->json(['status' => 'invalid_month'], 422);
    }

    $monthsToCancel = array_slice($schoolMonths, $cancelIndex);

    // LOCKED MONTHS: every month that will be canceled is checked
    if ($response = $this->lockedMonthsResponse($monthsToCancel)) {
        return $response;
    }

    $affected = Payment::where('student_id', $studentId)
        ->whereIn('month', $monthsToCancel)
        ->get(['id']);

    Payment::whereIn('id', $affected->pluck('id'))
        ->update(['status' => 'canceled']);

    $updated = $affected->map(fn($p) => [
        'payment_id' => $p->id,
        'status'     => 'canceled'
    ])->values();

    $this->logHistory(
        "Toutes les classes annulées à partir du mois $month : "
        . $this->studentLabel($studentId)
        . ' | ' . $affected->count() . ' paiement(s) annulé(s)'
    );

    return response()->json([
        'status'  => 'canceled',
        'allUpdated' => $updated
    ]);
}














//-----------------------------------------------------------------------------------------------

















public function setPaymentAll(Request $request)
{
    $studentId = (int) $request->studentId;
    $month     = (int) $request->month;
    $schoolMonths = [9,10,11,12,1,2,3,4,5,6];

    $clickedIndex = array_search($month, $schoolMonths, true);

    // Without this guard an invalid month made `$index > false` true for almost
    // every month and reactivated canceled payments in months nobody clicked.
    if ($clickedIndex === false) {
        return response()->json(['status' => 'invalid_month'], 422);
    }

    /*
     * LOCKED MONTHS
     * Same reasoning as setPayment(): the following months can only be
     * touched when reactivating, and they come later than the clicked one.
     */
    if ($response = $this->lockedMonthsResponse([$month])) {
        return $response;
    }

    $payments = Payment::where('student_id', $studentId)
        ->where('month', $month)
        ->get();

    $updated = [];

    foreach($payments as $p){
        if($p->status==='impaye'){

            $p->status='paye';
            $p->save();
                    $updated[] = [
            'payment_id' => $p->id,
            'status' => 'paye'
        ];

        }
    }



    foreach ($schoolMonths as $index => $m) {

        $paymentss = Payment::where('student_id', $studentId)
            ->where('month', $m)
            ->get();

        foreach($paymentss as $p){
            if($p->status==='canceled'){
                if ($index === $clickedIndex) {
                    $p->status = 'paye';
                    $p->save();
                    $updated[] = ['payment_id' => $p->id, 'status' => 'paye'];
                }
                elseif ($index > $clickedIndex) {
                    $p->status = 'impaye';
                    $p->save();
                    $updated[] = ['payment_id' => $p->id, 'status' => 'impaye'];
                }
            }
        }
    }

    $this->logHistory(
        "Paiement de toutes les classes pour le mois $month : "
        . $this->studentLabel($studentId)
        . ' | ' . count($updated) . ' paiement(s) modifié(s)'
    );

    return response()->json([
        'success' => true,
        'updated' => $updated
    ]);

}


public function getRegistredClasses(){
    $classes = DB::table('classes')
        ->join('niveaux', 'classes.niveau_id', '=', 'niveaux.id')
        ->join('matieres', 'classes.matiere_id', '=', 'matieres.id')
        ->join('classes', 'payment.class_id', '=', 'classes.id')
        ->select(
            'niveaux.id as niveau_id',
            'niveaux.name as niveau_name',
            'matieres.id as matiere_id',
            'matieres.name as matiere_name',
            'classes.id as class_id',
            'classes.price as matiere_price',
        )->where('',)
        ->get();

    $grouped = collect($classes)
        ->groupBy('niveau_id')
        ->map(function ($values) {
            return [
               //used to return a json table in order to send it to the front end 
               //keys       =>    values
                'niveau_id' => $values->first()->niveau_id,
                'niveau_name' => $values->first()->niveau_name,
                'matieres' => $values->map(function ($class) {
                    return [
                        'matiere_id' => $class->matiere_id,
                        'matiere_name' => $class->matiere_name,
                        'matiere_price' => $class->matiere_price,
                        'class_id' => $class->class_id,
                    ];
                })->toArray(),
            ];
        })
        ->values()
        ->toArray();

    return response()->json([
        'classes' => $grouped
    ]);
}



//---------------------------------------------------------------------------------------------



public function getClassesForUpdate($studentId)
{
    // Get the student's niveau from his existing payments
    $niveauId = DB::table('payments')
        ->where('student_id', $studentId)
        ->value('niveau_id');

    if (!$niveauId) {
        return response()->json([
            'classes' => []
        ]);
    }

    // Get only classes/subjects belonging to this niveau
    $classes = DB::table('classes')
        ->join('niveaux', 'classes.niveau_id', '=', 'niveaux.id')
        ->join('matieres', 'classes.matiere_id', '=', 'matieres.id')
        ->where('classes.niveau_id', $niveauId)
        ->select(
            'niveaux.id as niveau_id',
            'niveaux.name as niveau_name',
            'matieres.id as matiere_id',
            'matieres.name as matiere_name',
            'classes.id as class_id',
            'classes.price as matiere_price'
        )
        ->get();

    return response()->json([
        'classes' => $classes
    ]);
}






//--------------------------------------------------------------------------------------






public function update(Request $request, $studentId)
{
    /*
     * The old "restricted = editing disabled" block was removed:
     * restrictions are now month based. Every month that this request
     * would touch is checked below, inside the transaction, so a locked
     * month rolls the whole save back.
     */

    $validated = $request->validate([
        'name' => 'required|string|max:255',
        'lastname' => 'required|string|max:255',
        'studentphone' => 'nullable|string|max:20',
        'parentname' => 'nullable|string|max:255',
        'parentphone' => 'nullable|string|max:20',
        'groupe' => 'nullable|integer|min:1',
        'date' => 'nullable|date',

        'payments' => 'nullable|array',
        'payments.*.id' => 'required|integer|exists:payments,id',
        'payments.*.price' => 'nullable|numeric|min:0',
        'payments.*.status' => 'nullable|in:paye,impaye,canceled',

        'apply_next_months' => 'nullable|array',

        'new_classes' => 'nullable|array',
        'new_classes.*' => 'integer|exists:classes,id',
        'new_classes_prices' => 'nullable|array',
        'new_classes_prices.*' => 'nullable|numeric|min:0',
        'new_classes_dates' => 'nullable|array',
        'new_classes_dates.*' => 'nullable|date',

        'selected_month' => 'nullable|integer|between:1,12',
    ]);

    try {

        DB::transaction(function () use ($validated, $studentId) {

            DB::table('students')
                ->where('id', $studentId)
                ->update([
                    'name' => $validated['name'],
                    'lastname' => $validated['lastname'],
                    'parentname' => $validated['parentname'] ?? null,
                    'studentphone' => $validated['studentphone'] ?? null,
                    'parentphone' => $validated['parentphone'] ?? null,
                    'updated_at' => now()
                ]);

            $schoolMonths = [9,10,11,12,1,2,3,4,5,6];

            if (!empty($validated['payments']) && !empty($validated['selected_month'])) {

                foreach ($validated['payments'] as $payment) {

                    $paymentRow = DB::table('payments')
                        ->where('id', $payment['id'])
                        ->where('student_id', $studentId)
                        ->first();

                    if (!$paymentRow) continue;

                    $classPrice = DB::table('classes')
                        ->where('id', $paymentRow->class_id)
                        ->value('price');

                    $newPrice = $payment['price'] ?? $paymentRow->price;
                    $status = $payment['status'] ?? $paymentRow->status;
                    $reduction = $newPrice < $classPrice ? 1 : 0;

                   $monthsToUpdate = [];

$schoolMonths = [9,10,11,12,1,2,3,4,5,6];

$applyNext = !empty($validated['apply_next_months'][$payment['id']]);

if ($applyNext) {
    $order = [9,10,11,12,1,2,3,4,5,6];

    $startMonthInt = (int) $paymentRow->month;

    $idx = array_search($startMonthInt, $order, true);

    if ($idx === false) {
        continue;
    }

    $monthsToUpdate = array_slice($order, $idx);
} else {
    $monthsToUpdate = [(int) $paymentRow->month];
}

// LOCKED MONTHS: reject (and roll back) if any month to update is locked
if (!empty($this->lockedMonthsAmong($monthsToUpdate))) {
    throw new \DomainException('This action touches months that are locked for your account.');
}

DB::table('payments')
    ->where('student_id', $studentId)
    ->where('class_id', $paymentRow->class_id)
    ->whereIn('month', $monthsToUpdate)
    ->update([
        'price' => $newPrice,
        'reduction' => $reduction,
        'status' => $status,
        'groupe' => $validated['groupe'] ?? null,
        'updated_at' => now()
    ]);
                    
                    
                }
            }

            if (!empty($validated['new_classes'])) {

                // LOCKED MONTHS: a new class inserts one payment row for EVERY
                // school month, so it is refused while any month is locked.
                if (!empty($this->lockedMonthsAmong($schoolMonths))) {
                    throw new \DomainException('This action touches months that are locked for your account.');
                }

                foreach ($validated['new_classes'] as $classId) {

                    $class = DB::table('classes')->where('id', $classId)->first();
                    if (!$class) continue;

                    $classPrice = $class->price;
                    $enteredPrice = $validated['new_classes_prices'][$classId] ?? null;
                    $finalPrice = $enteredPrice ?? $classPrice;
                    $reduction = $finalPrice < $classPrice ? 1 : 0;

                    $dateInput = $validated['new_classes_dates'][$classId] ?? now();
                    $enrollmentDate = \Carbon\Carbon::parse($dateInput);

                    foreach ($schoolMonths as $month) {
                        DB::table('payments')->insert([
                            'student_id' => $studentId,
                            'class_id' => $class->id,
                            'matiere_id' => $class->matiere_id,
                            'niveau_id' => $class->niveau_id,
                            'price' => $finalPrice,
                            'reduction' => $reduction,
                            'month' => $month,
                            'day' => $enrollmentDate->day,
                            'status' => 'impaye',
                            'groupe' => $validated['groupe'] ?? null,
                            'date' => $enrollmentDate->toDateString(),
                            'created_at' => now(),
                            'updated_at' => now()
                        ]);
                    }
                }
            }
        });

        // Logged only after the transaction succeeded
        $details = [];
        if (!empty($validated['payments']) && !empty($validated['selected_month'])) {
            $details[] = count($validated['payments']) . ' paiement(s) modifié(s)';
        }
        if (!empty($validated['new_classes'])) {
            $details[] = count($validated['new_classes']) . ' classe(s) ajoutée(s)';
        }

        $this->logHistory(
            'Étudiant modifié : ' . $this->studentLabel($studentId)
            . (empty($details) ? '' : ' | ' . implode(', ', $details))
        );

        return response()->json([
            'message' => 'Student updated successfully',
            'type' => 'success'
        ]);

    } catch (\DomainException $e) {
        // Locked month: nothing was saved (the transaction rolled back)
        return response()->json([
            'message' => $e->getMessage(),
            'type' => 'error'
        ], 403);

    } catch (\Throwable $e) {
        Log::error($e->getMessage());

        return response()->json([
            'message' => 'Update failed',
            'type' => 'error'
        ], 500);
    }
}




//-----------------------------------------------------------------------------



}