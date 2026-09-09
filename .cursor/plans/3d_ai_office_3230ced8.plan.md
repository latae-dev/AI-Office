---
name: 3D AI Office
overview: Scaffold a full-stack Next.js app with a single-page 3D office where six website-team AI agents (PM, UX, Architect, FE, BE, QA) run real LLM work, persist tasks/artifacts in PostgreSQL, and show team, work, and workflow live on one screen.
todos:
  - id: scaffold
    content: Scaffold Next.js + TS + Tailwind + Prisma + Docker Postgres + next-intl + env templates
    status: completed
  - id: domain
    content: Prisma schema, repositories, seed 6 agents and workflow stages
    status: completed
  - id: services-api
    content: Workflow/task/project services, guarded transitions, thin API routes
    status: completed
  - id: llm-orchestrator
    content: OpenAI-compatible LLM client, role prompts, orchestrator with locks + AgentRun audit + SSE
    status: completed
  - id: office-3d
    content: "React Three Fiber office: desks, agents, status lights, floor pipeline, HUD overlays"
    status: completed
  - id: wire-verify
    content: Wire live data to the scene, i18n, then verify create-project to QA flow in the browser
    status: completed
isProject: false
---

# สำนักงาน AI Agents แบบ 3D

โปรเจกต์ว่างอยู่ มีแค่ [`.cursorrules`](.cursorrules) จึงต้อง scaffold ทั้งระบบ จากนั้นทำหน้าเดียวที่เห็นทีม งาน และ workflow พร้อม Agent 6 บทบาทที่เรียก LLM จริงแล้วบันทึกผลลงฐานข้อมูล

## สิ่งที่ผู้ใช้จะได้ในรอบแรก

หน้าเดียวเต็มจอ: ออฟฟิศ 3D + HUD กระจกด้านข้าง

- **ทีม:** 6 โต๊ะ — Product Manager, UX/UI Designer, Architect/Tech Lead, Frontend Developer, Backend Developer, QA/Tester
- **งาน:** การ์ดงานลอยเหนือโต๊ะ + แผงรายการงานเมื่อคลิก Agent
- **Workflow:** เส้น pipeline บนพื้นห้อง + legend สถานะ
- **AI จริง:** กดเริ่มงานแล้ว Agent ตามคิวเรียก LLM ตามบทบาท เขียน artifact (สเปก / ดีไซน์ / สถาปัตย์ / โค้ด / รายงานเทส) แล้วเลื่อน stage ให้อัตโนมัติ

รอบนี้ **ยังไม่รันโค้ดใน sandbox และยังไม่อัปโหลดขึ้นเซิร์ฟเวอร์** — Frontend/Backend สร้างไฟล์เป็นข้อความในฐานข้อมูล QA รีวิวจาก artifact เหล่านั้น

```mermaid
flowchart LR
  intake[Intake]
  spec[Specification]
  design[Design]
  arch[Architecture]
  dev[Development]
  qa[QA]
  done[Done]
  intake --> spec --> design --> arch --> dev --> qa --> done
```

ลำดับงานบังคับ: PM เขียนสเปก → UX เขียน UI spec → Tech Lead ออกแบบระบบ → FE และ BE ทำงานคู่ขนานได้ → QA ตรวจ → Done  
ถ้า stage ยังไม่ถึง จะไม่ให้ Agent คนนั้นรับงาน (guard ตาม workflow)

## Tech stack

- **Frontend:** Next.js (App Router) + TypeScript + Tailwind
- **3D:** Three.js + React Three Fiber + `@react-three/drei` (OrbitControls, Html labels)
- **HUD:** แผง 2D ทับบน Canvas (ไม่ใช้ UI kit หนัก)
- **i18n:** `next-intl` — ค่าเริ่มต้นภาษาไทย มีคีย์อังกฤษคู่
- **API:** Next.js Route Handlers เป็นชั้น I/O บาง ๆ
- **Logic:** Services + Repositories ตาม `.cursorrules`
- **DB:** PostgreSQL + Prisma (Docker Compose)
- **LLM:** client แบบ OpenAI-compatible ผ่าน env (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`) ใช้ได้กับ OpenAI / OpenRouter / Ollama
- **Realtime:** SSE จาก `/api/events` เพื่ออัปเดตสถานะ Agent ในฉาก 3D

## โครงสร้างโฟลเดอร์หลัก

- [`src/app/page.tsx`](src/app/page.tsx) — หน้าออฟฟิศเดียว
- [`src/app/api/`](src/app/api/) — routes: projects, agents, tasks, workflows, runs, events
- [`src/services/`](src/services/) — `workflow-service`, `task-service`, `orchestrator-service`, `llm-service`
- [`src/repositories/`](src/repositories/) — Prisma data access
- [`src/components/office/`](src/components/office/) — ฉาก 3D (พื้น, โต๊ะ, Agent, pipeline)
- [`src/components/hud/`](src/components/hud/) — แผงโปรเจกต์, งาน, รายละเอียด Agent, ปุ่มเริ่มรัน
- [`prisma/schema.prisma`](prisma/schema.prisma)
- [`messages/th.json`](messages/th.json), [`messages/en.json`](messages/en.json)

## โมเดลข้อมูล

- **Project** — โปรเจกต์เว็บที่ทีมกำลังทำ
- **Agent** — ชื่อ, บทบาท, สถานะ (`idle` / `working` / `blocked` / `reviewing`), ตำแหน่งโต๊ะ
- **Task** — ผูกโปรเจกต์ + stage + assignee
- **WorkflowStage** — ค่าคงที่ของ pipeline พร้อม transition ที่อนุญาต
- **Artifact** — ผล LLM (markdown/โค้ด) ผูกกับ task และบทบาทผู้สร้าง
- **AgentRun** — ประวัติการเรียก LLM (สถานะ, เวลา UTC, error ที่ไม่โชว์ secret)

Seed 6 Agent คงที่ตอน `prisma db seed` ไม่ให้สร้างบทบาทซ้ำมั่ว

## การทำงานของ LLM

`OrchestratorService` ใน transaction + lock แถว task:

1. หา task ถัดไปที่ stage ตรงบทบาทและไม่ถูก lock
2. ตั้ง Agent เป็น `working`
3. ประกอบ prompt จากบทบาท + artifact ก่อนหน้า
4. เรียก LLM
5. บันทึก Artifact + AgentRun
6. เลื่อน stage ตามกฎ (หลัง FE **และ** BE เสร็จจึงเข้า QA)
7. ตั้ง Agent กลับ `idle` หรือ `blocked` ถ้า LLM ล้มเหลว

Prompt แต่ละบทบาทแยกไฟล์ใน `src/services/prompts/` ไม่ฝังใน controller

## ฉาก 3D หน้าเดียว

เลย์เอาต์ออฟฟิศโลว์โพลี (กล่อง/แคปซูล ไม่ต้องโหลดโมเดลหนัก):

```
[PM]              [UX/UI]
      [Architect]
[Frontend]        [Backend]
         [QA]
   โต๊ะกลาง: pipeline ของโปรเจกต์ปัจจุบัน
```

- กล้องหมุน/ซูมได้, คลิก Agent เพื่อโฟกัสและเปิดแผงขวา
- ไฟสถานะบนหัว: น้ำเงิน = working, เขียว = idle, ส้ม = blocked, ม่วง = reviewing
- ป้ายชื่อ + ชื่องานปัจจุบัน (Html overlay)
- เส้น workflow บนพื้นเปลี่ยนสีตาม stage ที่เสร็จ
- HUD ซ้าย: เลือก/สร้างโปรเจกต์, รายการงานตาม stage
- HUD ขวา: รายละเอียด Agent, artifact ล่าสุด, ปุ่ม “ให้ Agent คนนี้ทำงาน”
- ต้องมี loading / empty / error ตาม `.cursorrules`

สถานะในฉาก subscribe SSE ไม่ต้องรีเฟรชหน้า

## ความปลอดภัยและข้อจำกัดที่ต้องทำตาม

- ไม่ hardcode API key / connection string — ใช้ `.env.example`
- Validate body ทุก API, error ไม่เปิดเผย stack/secret
- ข้อความ UI ทั้งหมดเป็น translation keys
- datetime เก็บ UTC แสดงตาม timezone ของเบราว์เซอร์
- ไม่แก้ migration ที่รันแล้ว (จะมีแค่ migration แรก)

## ลำดับลงมือ (หลังอนุมัติแผน)

1. Scaffold Next.js, Tailwind, Prisma, Docker Postgres, i18n, env
2. Schema + repositories + seed 6 Agent
3. Workflow/task services + API
4. LLM client + orchestrator + SSE
5. ฉาก 3D + HUD แล้วต่อ live data
6. ตรวจ typecheck/lint และเปิดเบราว์เซอร์ไล่ flow: สร้างโปรเจกต์ → รัน PM → ไหลถึง QA
