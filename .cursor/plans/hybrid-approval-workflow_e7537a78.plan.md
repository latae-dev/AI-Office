---
name: hybrid-approval-workflow
overview: ปรับวงจร AI-Office ให้ agent ทำงานอัตโนมัติตามลำดับเดิม แต่ทุก artifact ต้องผ่านการอนุมัติของผู้ควบคุมก่อนส่งต่อ หากขอแก้ไข ระบบจะเก็บเหตุผล สร้างงาน revision ให้ agent เดิม และรักษาประวัติทุกครั้งอย่างตรวจสอบย้อนหลังได้
todos:
  - id: approval-schema
    content: เพิ่ม migration, approval model/statuses, repositories และ DTO/mappers
    status: completed
  - id: workflow-gates
    content: แยก run completion จาก approval transition พร้อม transaction และ approved-only artifacts
    status: completed
  - id: approval-api-ui
    content: เพิ่ม decision API, approval queue/panel, gate indicators และ mobile states
    status: completed
  - id: handoff-i18n-docs
    content: ย้าย handoff ไปหลังอนุมัติ พร้อมอัปเดตภาษา seed และเอกสาร
    status: completed
  - id: verify-workflow
    content: เพิ่ม tests ทุก transition/concurrency แล้วรัน test, lint, typecheck, build และ Prisma checks
    status: completed
isProject: false
---

# วงจร Hybrid Approval สำหรับ AI-Office

## ขอบเขตและหลักการ
- คง 6 บทบาทและลำดับ `PM → UX → Architect → Frontend + Backend → QA` โดย Frontend/Backend ทำและอนุมัติแยกกันได้
- ระบบ auto-dispatch เดิมยังทำงานเมื่อเปิดหน้า Office แต่ server เป็นผู้บังคับ gate เสมอ จึงข้ามการอนุมัติผ่านปุ่ม manual หรือเรียก API ตรงไม่ได้
- สมมติฐานตามที่เลือก: ผู้ควบคุมระบบคนเดียว ไม่มีระบบ login/สิทธิ์หลายผู้ใช้ในรอบนี้; บันทึก artifact, ผลตัดสิน, feedback และเวลาแบบ immutable

```mermaid
flowchart LR
  Intake[สร้างโครงการ] --> PM[PMสร้างSpec]
  PM --> PMGate{อนุมัติSpec}
  PMGate -->|อนุมัติ| UX[UXสร้างDesign]
  PMGate -->|ขอแก้ไข| PM
  UX --> UXGate{อนุมัติDesign}
  UXGate -->|อนุมัติ| Arch[Architectสร้างArchitecture]
  UXGate -->|ขอแก้ไข| UX
  Arch --> ArchGate{อนุมัติArchitecture}
  ArchGate -->|อนุมัติ| Dev[FrontendและBackend]
  ArchGate -->|ขอแก้ไข| Arch
  Dev --> DevGate{อนุมัติทั้งสองชิ้น}
  DevGate -->|ขอแก้ไขเฉพาะชิ้น| Dev
  DevGate -->|อนุมัติครบ| QA[QAตรวจระบบ]
  QA --> QAGate{ตรวจรายงานQA}
  QAGate -->|PASSและอนุมัติ| Done[ปิดโครงการ]
  QAGate -->|FAILและยอมรับผล| Dev
  QAGate -->|ขอแก้รายงาน| QA
```

## 1. เพิ่มสถานะ review และประวัติการอนุมัติ
- เพิ่ม migration ใหม่เท่านั้นใน [`prisma/migrations`](prisma/migrations) และแก้ [`prisma/schema.prisma`](prisma/schema.prisma):
  - เพิ่ม `REVIEW_PENDING` และ `CHANGES_REQUESTED` ใน `TaskStatus` โดยคง `DONE` สำหรับงานที่อนุมัติแล้ว
  - เพิ่ม `ApprovalStatus = PENDING | APPROVED | CHANGES_REQUESTED`
  - เพิ่ม `ApprovalRequest` เชื่อม `Project`, `Task`, `Artifact` พร้อม `stage`, `role`, `status`, `feedback`, `version`, `decidedAt`, `createdAt`, `updatedAt`; บังคับหนึ่งคำขอต่อ artifact/task และทำ index สำหรับ pending queue กับประวัติโครงการ
- Artifact เดิมไม่ถูกเขียนทับ: ทุก revision เป็น task, run, artifact และ approval request ใหม่ ทำให้ย้อนหลังได้ครบ
- ปรับ [`prisma/seed.ts`](prisma/seed.ts) ให้ข้อมูลตัวอย่างสะท้อน approved, pending review และ changes-requested โดยไม่แก้ migration เดิม

## 2. แยก “สร้างผลงาน” ออกจาก “ส่งต่องาน”
- ปรับ pure rules ใน [`src/domain/workflow.ts`](src/domain/workflow.ts):
  - run สำเร็จจะจบที่ `REVIEW_PENDING` และสร้าง approval request โดยยังไม่เลื่อน stage/สร้างงานขั้นถัดไป
  - เพิ่มกฎตัดสิน approval แบบ exhaustive สำหรับทุก role และตรวจว่า Frontend/Backend ได้รับอนุมัติครบก่อนสร้าง QA task
  - การขอแก้ไขสร้าง task ใหม่ให้ role เดิมใน stage เดิม และใส่ feedback ลง task description/context
- แยก logic การตัดสินไปยัง service ใหม่ เช่น [`src/services/approval-service.ts`](src/services/approval-service.ts); API route ทำเฉพาะ validation/I/O ตาม architecture เดิม
- ปรับ [`src/services/orchestrator-service.ts`](src/services/orchestrator-service.ts): บันทึก artifact + task `REVIEW_PENDING` + approval `PENDING` + run `SUCCEEDED` + คืน agent เป็น `IDLE` ใน transaction เดียว โดยไม่ advance project
- Approval transaction จะ lock project, ตรวจ `PENDING` และ optimistic `version`, เปลี่ยน task/approval และสร้าง downstream/rework tasks แบบ atomic/idempotent เพื่อกัน double-click และหลาย request พร้อมกัน
- Server-side claim ใน [`src/repositories/task-repository.ts`](src/repositories/task-repository.ts) ต้องรับเฉพาะ active task ของ stage ปัจจุบัน; pending review ห้ามรันซ้ำ แต่ระหว่างรอ Frontend ยังอนุญาตให้ Backend ทำงานคู่ขนานได้

## 3. กติกา artifact และ QA ที่ปลอดภัย
- เพิ่ม [`src/repositories/approval-repository.ts`](src/repositories/approval-repository.ts) และขยาย artifact/task/project repositories สำหรับ pending queue, approved artifact และ conditional decision
- ส่งให้ agent ขั้นถัดไปเฉพาะ artifact revision ที่ `APPROVED`; pending/rejected artifact ยังเห็นใน audit history แต่ไม่เข้า prompt โดยปรับ [`src/services/prompts/index.ts`](src/services/prompts/index.ts) และ query ใน orchestrator
- QA ใช้เฉพาะ Frontend/Backend/Architecture revision ที่อนุมัติแล้วใน [`src/domain/qa-review.ts`](src/domain/qa-review.ts)
- รายงาน QA ทุกฉบับต้องรอผู้ใช้:
  - `PASS` + อนุมัติ → `DONE`
  - `FAIL` + “ยอมรับผลและส่งแก้” → สร้าง rework เฉพาะ role ที่ QA ระบุ
  - “ขอแก้รายงาน” → ส่งกลับ QA agent เดิมพร้อม feedback
- ยกเลิกพฤติกรรมเสี่ยงที่ปิดโครงการเป็น `DONE` อัตโนมัติเมื่อ QA fail ครบ 3 รอบ; ใช้จำนวนรอบเป็นคำเตือนค่าใช้จ่าย/คุณภาพ แต่การปิดโครงการต้องมาจาก QA PASS ที่ผู้ใช้อนุมัติเท่านั้น
- Delivery/preview ใน [`src/services/delivery-service.ts`](src/services/delivery-service.ts) เลือกเฉพาะ revision ที่อนุมัติ เพื่อไม่ส่งไฟล์ pending/rejected

## 4. API และ snapshot contract
- เพิ่ม endpoint ตัดสิน เช่น [`src/app/api/approvals/[approvalId]/route.ts`](src/app/api/approvals/[approvalId]/route.ts) รับ `action: APPROVE | REQUEST_CHANGES`, บังคับ feedback ที่ trim แล้วเมื่อขอแก้ และจำกัดความยาว; คืน `400/404/409` ด้วย error key เดิม
- เพิ่ม client mutation ใน [`src/lib/client-api.ts`](src/lib/client-api.ts)
- ขยาย strict DTO ใน [`src/types/office.ts`](src/types/office.ts), mapper และ [`src/services/office-service.ts`](src/services/office-service.ts) ด้วย approval queue/history, artifact approval status และจำนวนรออนุมัติต่อโครงการ
- SSE เดิมใน [`src/app/api/events/route.ts`](src/app/api/events/route.ts) ส่งสถานะ review ผ่าน snapshot โดยไม่เพิ่ม realtime dependency

## 5. หน้าตรวจและอนุมัติที่ใช้งานได้ทั้ง desktop/mobile
- สร้าง [`src/components/hud/approval-panel.tsx`](src/components/hud/approval-panel.tsx): แสดง role/stage/revision/เวลา, artifact เต็ม, QA verdict, previous feedback และปุ่มตามบริบท
  - ปุ่มอนุมัติทั่วไป: “อนุมัติและส่งต่อ”
  - QA FAIL: “ยอมรับผลและส่งกลับแก้ไข”
  - ปุ่มขอแก้ไขเปิด textarea; ต้องระบุเหตุผลก่อน submit พร้อม loading, validation, conflict และ retry states
- ผูก panel/queue ใน [`src/components/office/office-experience.tsx`](src/components/office/office-experience.tsx) และเพิ่มทางเข้า mobile โดยไม่บัง 3D scene; หากมีหลาย pending items ให้เรียง FIFO แต่ผู้ใช้เลือกดูแต่ละรายการได้
- ปรับ [`src/components/hud/workflow-hud.tsx`](src/components/hud/workflow-hud.tsx), [`src/components/hud/project-panel.tsx`](src/components/hud/project-panel.tsx) และ [`src/components/hud/agent-panel.tsx`](src/components/hud/agent-panel.tsx) ให้แสดง `รอตรวจ`, `ขอแก้ไข`, revision history และ progress ตาม gate ที่อนุมัติจริงแทนเปอร์เซ็นต์จากจำนวน task ซึ่งบิดเบือนเมื่อมี rework
- ปรับ [`src/hooks/use-workflow-pipeline.ts`](src/hooks/use-workflow-pipeline.ts) ให้ไม่ส่ง pending/rejected work และแสดง auto-run error แทนการกลืน error; server validation ยังคงเป็น source of truth
- เปลี่ยน handoff ใน [`src/hooks/use-office-stream.ts`](src/hooks/use-office-stream.ts) และ [`src/domain/handoff.ts`](src/domain/handoff.ts) ให้เริ่มหลัง approval decision ไม่ใช่หลัง run success: approved ส่งต่อ, QA FAIL ที่ยอมรับส่งกลับ dev, rejected อยู่กับ agent เดิมเพื่อ revision

## 6. Localization, เอกสาร และ compatibility
- เพิ่มข้อความไทย/อังกฤษครบสำหรับ statuses, approval actions, feedback, conflicts, QA warning และ empty/error states ใน [`messages/th.json`](messages/th.json) และ [`messages/en.json`](messages/en.json); ไม่ hardcode user-facing text
- อัปเดต [`README.md`](README.md) และ [`SETUP.md`](SETUP.md) อธิบายวงจรใหม่, ความหมายของ gate, auto-run ที่ต้องเปิดหน้า Office, recovery และข้อจำกัด single trusted operator
- รักษา API เดิม (`POST /api/runs`, project create, SSE, download/preview) และข้อมูลโครงการเดิม; migration จะถือ artifact เก่าเป็น approved หรือ backfill อย่างชัดเจนเพื่อไม่ทำให้ project ปัจจุบันหยุดค้าง

## 7. การทดสอบและตรวจรับ
- ขยาย [`src/domain/workflow.test.ts`](src/domain/workflow.test.ts) ครอบคลุมทุก transition, rejection-to-same-role, parallel dev approvals, duplicate decision, stale artifact, QA PASS/FAIL และไม่ปิดโครงการเมื่อ QA fail
- ขยาย [`src/domain/handoff.test.ts`](src/domain/handoff.test.ts), QA/delivery tests และเพิ่ม service/repository integration testsเท่าที่โครงสร้างปัจจุบันรองรับ สำหรับ transaction/idempotency และ approved-only selection
- เพิ่ม component testsเฉพาะเมื่อไม่ต้องเพิ่ม dependency; มิฉะนั้นตรวจ UI ผ่าน type/lint/build และ manual scenario ทั้ง mock mode:
  1. happy path พร้อมอนุมัติครบ
  2. reject/revise ในทุก stage
  3. Frontend/Backend เสร็จและอนุมัติคนละเวลา
  4. QA FAIL ส่งกลับ role เดียว/สอง role แล้ว PASS
  5. double-click/concurrent approval, LLM failure และ stale run recovery
- รัน `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` และ Prisma validation/generation; ตรวจว่าไม่มี lint/type errors ใหม่และ migration ใช้กับฐานข้อมูลว่างและฐานเดิมได้