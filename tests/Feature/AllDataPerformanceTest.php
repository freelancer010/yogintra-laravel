<?php
namespace Tests\Feature;

use App\Http\Middleware\OperationMiddleware;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AllDataPerformanceTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default'=>'sqlite','database.connections.sqlite.database'=>':memory:']);
        DB::purge('sqlite');
        Schema::create('leads',function(Blueprint $table){
            $table->increments('id');
            foreach(['name','number','country','state','city','class_type','created_date','private_notes'] as $field) $table->text($field)->nullable();
            $table->integer('status')->default(1);
        });
        $this->withoutMiddleware(OperationMiddleware::class);
    }

    public function test_list_fetches_only_display_fields_without_querying_yoga(): void
    {
        // No yoga table exists: an unnecessary yoga query would fail this test.
        DB::table('leads')->insert(['name'=>'Sample','private_notes'=>str_repeat('private data ',1000),'class_type'=>'Private Online Yoga Session','status'=>5]);
        $response=$this->postJson('/allData')->assertOk()->assertJsonPath('success',1);
        $row=$response->json('data.0');
        $this->assertCount(9,$row);
        $this->assertArrayNotHasKey('private_notes',$row);
        $this->assertArrayNotHasKey('yoga',$response->json());
        $this->assertSame('Private Online Yoga',$row['class_type']);
        $this->assertLessThan(1000,strlen($response->getContent()));
    }

    public function test_filters_include_the_whole_end_day_and_preserve_status_scope(): void
    {
        DB::table('leads')->insert([
            ['id'=>1,'created_date'=>'2026-12-08 23:59:59','status'=>1],
            ['id'=>2,'created_date'=>'2026-12-09 00:00:00','status'=>1],
            ['id'=>3,'created_date'=>'2026-12-08 12:00:00','status'=>0],
            ['id'=>4,'created_date'=>'2026-12-08 12:00:00','status'=>6],
            ['id'=>5,'created_date'=>'2026-12-07 23:59:59','status'=>3],
        ]);
        $this->postJson('/allData',['startDate'=>'2026-12-08','endDate'=>'2026-12-08'])
            ->assertOk()->assertJsonCount(1,'data')->assertJsonPath('data.0.id',1);
        $this->postJson('/allData')->assertOk()->assertJsonCount(3,'data');
    }

    public function test_empty_results_and_invalid_dates(): void
    {
        $this->postJson('/allData')->assertOk()->assertJsonPath('data',[])->assertJsonPath('success',0);
        $this->postJson('/allData',['startDate'=>'invalid'])->assertUnprocessable();
        $this->postJson('/allData',['startDate'=>'2026-12-09','endDate'=>'2026-12-08'])->assertUnprocessable();
    }
}
