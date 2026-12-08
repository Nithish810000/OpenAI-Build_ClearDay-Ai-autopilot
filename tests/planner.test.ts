import test from "node:test";
import assert from "node:assert/strict";
import { demoPlan, intakeSchema, validateGrounding } from "../lib/planner";
import { isSameOrigin } from "../lib/http";
const input = { currentDate: "2026-12-08", documents: [{name:"Notice.txt",type:"text/plain",text:"Return the permission form by July 23, 2026 with ₹450."}] };
test("valid text demo retains evidence and honest mode", () => {
 const parsed = intakeSchema.parse(input), plan = demoPlan(parsed);
 assert.equal(plan.mode,"demo"); assert.equal(plan.tasks[0].sourceName,"Notice.txt");
 assert.equal(plan.tasks[0].dueDate,"2026-07-23"); assert.equal(plan.tasks[0].needsReview,true);
 validateGrounding({briefing:plan.briefing,tasks:plan.tasks.map(({id,status,createdAt,...rest})=>{void id;void status;void createdAt;return rest;})},parsed);
});
test("duplicate names, empty text, and spoofed binary data are rejected", () => {
 assert.equal(intakeSchema.safeParse({...input,documents:[input.documents[0],input.documents[0]]}).success,false);
 assert.equal(intakeSchema.safeParse({...input,documents:[{name:"a",type:"text/plain",text:""}]}).success,false);
 assert.equal(intakeSchema.safeParse({...input,documents:[{name:"a.pdf",type:"application/pdf",data:"data:image/png;base64,YQ=="}]}).success,false);
});
test("fabricated or mismatched evidence is rejected", () => {
 const parsed = intakeSchema.parse(input), plan=demoPlan(parsed);
 assert.throws(()=>validateGrounding({...plan,tasks:[{...plan.tasks[0],evidence:"invented obligation"}]},parsed));
 assert.throws(()=>validateGrounding({...plan,tasks:[{...plan.tasks[0],sourceName:"other.txt"}]},parsed));
});
test("keyless demo refuses binary sources",()=>assert.throws(()=>demoPlan(intakeSchema.parse({...input,documents:[{name:"a.pdf",type:"application/pdf",data:"data:application/pdf;base64,YQ=="}]}))));
test("cross-origin mutations are rejected",()=>{
 assert.equal(isSameOrigin(new Request("http://localhost:3000/api/tasks",{headers:{origin:"https://evil.example"}})),false);
 assert.equal(isSameOrigin(new Request("http://localhost:3000/api/tasks",{headers:{origin:process.env.BETTER_AUTH_URL||"http://localhost:3000"}})),true);
 assert.equal(isSameOrigin(new Request("http://localhost:3000/api/tasks")),false);
});

test("appointment dates without a preposition remain visible for conflict review", () => {
 const parsed=intakeSchema.parse({currentDate:"2026-12-08",documents:[{name:"Appointment.txt",type:"text/plain",text:"Alex has a dental cleaning Tuesday, July 21, 2026 at 9:30 AM."}]});
 assert.equal(demoPlan(parsed).tasks[0].dueDate,"2026-07-21");
});
