const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
class Element {
    constructor(tag='DIV') { this.tagName=tag; this.children=[]; this.attrs={}; this.classes=new Set(); this.classList={add:name=>this.classes.add(name),remove:name=>this.classes.delete(name)}; }
    append(child) {child.parentElement=this;this.children.push(child);}
    prepend(child) {child.parentElement=this;this.children.unshift(child);}
    remove() {if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(child=>child!==this);}
    setAttribute(key,value){this.attrs[key]=value;}
    querySelectorAll(selector){return this.children.filter(child=>selector==='.'+child.className);}
    closest(){return this.parentElement;}
}
const body=new Element(); const table=new Element('TABLE');body.append(table);
let request, prefilter, created, reusedRows, draws = 0;
const $ = () => ({DataTable(options){if(options)created=options;return {clear(){return this;},destroy(){},rows:{add(rows){reusedRows=rows;}},draw(){draws++;}};}});
$.fn={dataTable:{isDataTable:()=>false}};
$.ajaxPrefilter=callback=>{prefilter=callback;};
$.ajax=options=>{request=options;};
const context={$,URL,WeakMap,setTimeout,window:{location:{href:'http://localhost/leads'}},document:{createElement:tag=>new Element(tag.toUpperCase()),getElementById:()=>table,querySelector:()=>body}};
vm.createContext(context);
const source=fs.readFileSync('public/assets/js/custom.js','utf8');
vm.runInContext(source.slice(source.indexOf('function createDataTable('),source.indexOf('function notifyAlert(')),context);
const finish=vm.runInContext('beginTableLoad(document.getElementById("example1"))',context);
const second=vm.runInContext('beginTableLoad(document.getElementById("example1"))',context);
assert.equal(body.attrs['aria-busy'],'true');
assert.equal(body.children.filter(el=>el.className==='table-loading-indicator').length,1);
finish();assert.equal(body.attrs['aria-busy'],'true');
second(true);assert.equal(body.attrs['aria-busy'],'false');
assert.equal(body.children.some(el=>el.className==='table-load-error'),true);
const retry=vm.runInContext('beginTableLoad(document.getElementById("example1"))',context);
assert.equal(body.children.some(el=>el.className==='table-load-error'),false);
retry();retry();assert.equal(body.attrs['aria-busy'],'false');
(async()=>{
    let rendered=false;
    const promise=vm.runInContext('ajaxCallData("/lead", {}, "POST")',context).then(()=>{rendered=true;assert.equal(body.attrs['aria-busy'],'true');});
    request.success({data:[]}); request.complete({},'success');
    await promise;await new Promise(resolve=>setTimeout(resolve,5));
    assert.equal(rendered,true);assert.equal(body.attrs['aria-busy'],'false');
    const failed=vm.runInContext('ajaxCallData("/lead", {}, "POST")',context).catch(()=>{});
    request.error({status:500});request.complete({status:500},'error');
    await failed;await new Promise(resolve=>setTimeout(resolve,5));
    assert.equal(body.children.some(el=>el.className==='table-load-error'),true);
    vm.runInContext('createDataTable("example1", [{id:1}], [{data:"id"}])',context);
    assert.equal(created.buttons.length,2);
    assert.equal(created.buttons[0].className,'btn-sm table-export-button');
    $.fn.dataTable.isDataTable=()=>true;
    vm.runInContext('createDataTable("example1", [], [{data:"id"}], 0, {reuse:true,deferRender:true})',context);
    assert.equal(reusedRows.length,0);
    assert.equal(draws,1);
    let adminComplete;
    prefilter({url:'/admin/list_data'}, {}, {status:200,always(callback){adminComplete=callback;}});
    assert.equal(body.attrs['aria-busy'],'true');adminComplete();
    await new Promise(resolve=>setTimeout(resolve,5));assert.equal(body.attrs['aria-busy'],'false');
    console.log('PASS: overlapping loads, rendering completion, failure/retry, idempotent cleanup, compact exports, admin fragment loading');
})();
