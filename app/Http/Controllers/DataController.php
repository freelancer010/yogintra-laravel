<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DataController extends Controller
{
    public function viewAllData()
    {
        return view('allData');
    }

    public function allData(Request $request)
    {
        $filters = $request->validate([
            'startDate' => ['nullable', 'date_format:Y-m-d'],
            'endDate' => array_filter(['nullable', 'date_format:Y-m-d', $request->filled('startDate') ? 'after_or_equal:startDate' : null]),
        ]);
        $query = DB::table('leads')
            ->select(['id', 'name', 'number', 'country', 'state', 'city', 'class_type', 'created_date', 'status'])
            ->whereIn('status', [1, 2, 3, 4, 5]);

        if ($request->startDate) {
            $query->where('created_date', '>=', $filters['startDate']);
        }

        if ($request->endDate) {
            $query->where('created_date', '<', \Carbon\Carbon::parse($filters['endDate'])->addDay()->toDateString());
        }

        $leads = $query->orderBy('created_date', 'desc')->get()->toArray();

        foreach ($leads as &$item) {
            $item->class_type = $this->sanitizeClassType($item->class_type ?? '');
        }

        if (count($leads) > 0) {
            return response()->json([
                'success' => 1,
                'data' => $leads,
            ]);
        }

        return response()->json([
            'success' => 0,
            'data' => [],
            'message' => 'No data found!'
        ]);
    }

    public function rejected()
    {
        $query = DB::table('leads')->where('status', 4);

        if (session('admin_role_id') == 3) {
            $query->where('created_by', session('username'));
        }

        $rejected = $query->orderBy('id', 'desc')->get();

        foreach ($rejected as &$item) {
            $item->class_type = $this->sanitizeClassType($item->class_type ?? '');
        }

        return response()->json([
            'success' => count($rejected) > 0 ? 1 : 0,
            'data' => $rejected,
            'message' => count($rejected) > 0 ? null : 'No data found!'
        ]);
    }

    public function rejectedView()
    {
        return view('rejected');
    }

    public function toReject(Request $request)
    {
        $updated = DB::table('leads')->where('id', $request->id)->update([
            'status' => 4
        ]);

        return response()->json([
            'success' => 1,
            'message' => $updated ? 'Status Changed Successfully' : 'No attempts for telecalling found!'
        ]);
    }

    public function restore(Request $request)
    {
        $updated = DB::table('leads')->where('id', $request->id)->update([
            'status' => 1,
            'attempt1' => 0
        ]);

        return response()->json([
            'success' => 1,
            'message' => $updated ? 'Status Changed Successfully' : 'No attempts for telecalling found!'
        ]);
    }

    private function sanitizeClassType($type)
    {
        return str_replace(
            [' Session', ' Booking', 'Private Online Yoga', 'Private Online', 'Group Online Yoga', 'Group Online'],
            ['', '', 'Private Online', 'Private Online Yoga', 'Group Online', 'Group Online Yoga'],
            $type
        );
    }
}
