/** Exercises the real HTTP/auth/database boundary. Run against a local test instance. */
import assert from "node:assert/strict";
const base = process.env.SMOKE_URL || "http://localhost:3000";
async function request(path:string, init:RequestInit = {}, cookie = "") {
 return fetch(base+path,{...init,headers:{Origin:base,"Content-Type":"application/json",...(cookie ? {Cookie:cookie}:{}),...init.headers}});
}
async function signup() {
 const response = await request("/api/auth/sign-up/email",{method:"POST",body:JSON.stringify({name:"Fictional Smoke User",email:`smoke-${crypto.randomUUID()}@example.invalid`,password:crypto.randomUUID()+"aA1!"})});
 assert.equal(response.status,200,await response.clone().text());
 const cookies=response.headers.getSetCookie().map(s=>s.split(";")[0]).join("; ");assert.ok(cookies);return cookies;
}
assert.equal((await request("/api/tasks")).status,401);
const owner=await signup(),other=await signup();
const result=await request("/api/analyze",{method:"POST",body:JSON.stringify({currentDate:"2026-12-08",documents:[{name:"Fictional school.txt",type:"text/plain",text:"Return the school form by July 23, 2026 with ₹450."}]})},owner);
assert.equal(result.status,200,await result.clone().text());const plan=await result.json();assert.equal(plan.mode,"demo");assert.equal(plan.tasks.length,1);const id=plan.tasks[0].id;
const foreign=await request("/api/tasks",{},other);assert.equal((await foreign.json()).tasks.length,0);
assert.equal((await request(`/api/tasks/${id}`,{method:"PATCH",body:JSON.stringify({status:"completed"})},other)).status,404);
assert.equal((await request(`/api/tasks/${id}`,{method:"PATCH",body:JSON.stringify({status:"completed"})},owner)).status,200);
const saved=await (await request("/api/tasks",{},owner)).json();assert.equal(saved.tasks[0].status,"completed");
assert.equal((await request(`/api/tasks/${id}`,{method:"PATCH",headers:{Origin:"https://evil.example"},body:JSON.stringify({status:"open"})},owner)).status,403);
assert.equal((await request(`/api/tasks/${id}`,{method:"DELETE"},other)).status,404);
assert.equal((await request(`/api/tasks/${id}`,{method:"DELETE"},owner)).status,204);
assert.equal((await (await request("/api/tasks",{},owner)).json()).tasks.length,0);
console.log("PASS: signup, unauthenticated denial, text analysis, persistence, completion, cross-account isolation, origin checks, deletion.");
