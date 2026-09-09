---
name: Multi-project office
overview: ให้ 6 เอเจนต์ทำงานคนละโปรเจกต์พร้อมกันได้เมื่อบทไม่ชนกัน คิว FIFO เมื่อชนบทเดียวกัน และฉาก 3D เป็นออฟฟิศร่วมที่ไม่หยุดทั้งห้องตอนมีคนเดินส่งงาน
todos:
  - id: snapshot-queue
    content: เพิ่ม claimableWork ทั้งออฟฟิศ + currentProject บน agent + recentSucceededRuns ใน snapshot
    status: completed
  - id: pipeline-cross-project
    content: Pipeline จองงานข้ามโปรเจกต์ หยุดเฉพาะคนที่กำลังเดิน
    status: completed
  - id: global-walks
    content: Handoff จากรันทั้งออฟฟิศ ไม่ล้างเมื่อสลับโปรเจกต์
    status: completed
  - id: hud-project-label
    content: โชว์ชื่อโปรเจกต์ที่เอเจนต์กำลังทำบน nametag/roster/panel
    status: completed
  - id: verify-two-projects
    content: ทดสอบโดเมน + ตรวจสองโปรเจกต์บนเบราว์เซอร์
    status: completed
isProject: false
---

# หลายโปรเจกต์แบบออฟฟิศจริง

ทำได้ โดยยึดโมเดลที่เลือก: **คนละบททำคนละโปรเจกต์พร้อมกันได้** คนเดียวกันทำได้ครั้งละ 1 งาน (มี Pixel คนเดียว ถ้า A กับ B ทั้งคู่รอ frontend จะเข้าคิว)

```mermaid
flowchart LR
  subgraph office [Office 6 agents]
    Nova
    Lumen
    Atlas
    Pixel
    Nexus
    Quest
  end
  A[Project A DESIGN]
  B[Project B DEVELOPMENT]
  C[Project C QA]
  Nova -.->|idle no claim| wait[รอคิว]
  Lumen -->|working| A
  Pixel -->|working| B
  Nexus -->|working| B
  Quest -->|working| C
```

## พฤติกรรมที่แนะนำ (ยืนยันตอน approve)

- **ชนบทเดียวกัน:** งานที่เปิดนานสุดก่อน (FIFO จาก `task.createdAt`) การคลิกโปรเจกต์ใน HUD **ไม่แย่งคิว**
- **ฉาก 3D:** ออฟฟิศใบเดียว คนเดินส่งของจริง แม้ HUD จะเปิดดูโปรเจกต์อื่น
- **ระหว่างเดิน:** คนอื่นที่นั่งทำงานต่อได้ (วันนี้ [`use-workflow-pipeline.ts`](src/hooks/use-workflow-pipeline.ts) หยุดทั้งออฟฟิศเมื่อมี `handoffId`)
- **เดินซ้อน:** คิวเดินทีละคน กันชนในทางเดินกลาง; LLM ยังรันขนานได้
- **แท็บปิด:** คิวงานใหม่ยังผูกกับหน้าเว็บเหมือนเดิม ไม่ทำ background worker ในรอบนี้

แผงโปรเจกต์ยังเป็นตัว **เลือกดูรายละเอียด** ไม่ใช่ตัวล็อกว่าออฟฟิศทำได้แค่โปรเจกต์นั้น

## จุดที่ต้องเปลี่ยน

### 1. Snapshot มีงานทั้งออฟฟิศ ไม่ใช่แค่โปรเจกต์ที่เปิด

[`OfficeSnapshotDto`](src/types/office.ts) เพิ่มรายการงานที่จองได้ เช่น `claimableWork: { projectId, projectName, taskId, assigneeRole, createdAt }[]` คำนวณใน [`office-service.ts`](src/services/office-service.ts) จากโปรเจกต์ที่ยังไม่ `DONE` + `canRoleWorkAtStage`

[`AgentDto`](src/types/office.ts) เพิ่ม `currentProjectId` / `currentProjectName` จาก `currentTask` (mapper + include ใน [`agent-repository.ts`](src/repositories/agent-repository.ts))

ส่ง `recentSucceededRuns` ทั้งออฟฟิศ (จำกัดจำนวน) เพื่อให้เดินได้แม้รันไม่ได้อยู่ใน `selectedProject.runs`

### 2. Pipeline จองข้ามโปรเจกต์

[`use-workflow-pipeline.ts`](src/hooks/use-workflow-pipeline.ts): agent ที่ `IDLE` และ **ไม่ได้เดินอยู่** ไปจองรายการแรกใน `claimableWork` ของบทนั้น แล้ว `startAgentRun(projectId, agentId)` ของโปรเจกต์นั้น ไม่ผูกกับ `selectedProject`

Orchestrator ฝั่งเซิร์ฟเวอร์จองคนได้ครั้งละ 1 อยู่แล้ว (`claimForWork` + `errors.agentBusy`) ไม่ต้องเปลี่ยนกติกา lock

### 3. การเดินไม่ผูกกับโปรเจกต์ที่เลือก

[`use-office-stream.ts`](src/hooks/use-office-stream.ts):

- อย่ารีเซ็ตคิวเดินตอนสลับโปรเจกต์
- สร้าง handoff จากรันใหม่ทั้งออฟฟิศ โดยใช้ `currentStage` / งานเปิดของ **โปรเจกต์ของรันนั้น** ไม่ใช่ `selectedProject`
- หยุด pipeline เฉพาะ `fromAgentId` ที่กำลังเดิน ไม่หยุดทั้งทีม

Bug marker ใน [`office-canvas.tsx`](src/components/office/office-canvas.tsx) คงตามโปรเจกต์ที่เปิดดู (inspector) เพื่อไม่ให้สามเหลี่ยมแดงทับกันหลายเคส

### 4. HUD บอกว่าใครทำโปรเจกต์ไหน

Nametag / roster / agent panel โชว์ชื่อโปรเจกต์ที่ `currentProjectName` เมื่อ `WORKING` สตริง UI ยังใช้ i18n; ชื่อโปรเจกต์เป็นข้อมูลผู้ใช้

รายการโปรเจกต์ยังคลิกสลับดูงาน/ไฟล์ได้เหมือนเดิม

## นอกขอบเขตรอบนี้

- ไม่สร้างเอเจนต์ซ้ำต่อโปรเจกต์
- ไม่ให้โปรเจกต์ที่เปิดอยู่แซงคิว
- ไม่ย้าย scheduler ไปรันบนเซิร์ฟเวอร์เมื่อไม่มีเบราว์เซอร์

## ตรวจ

สร้าง 2 โปรเจกต์ต่อกันขณะหน้าเว็บเปิด: Lumen ควรเริ่มโปรเจกต์แรก ส่วน Nova ไปเริ่มโปรเจกต์สองได้เมื่อว่าง; Pixel ไม่ทำสองโปรเจกต์พร้อมกัน; สลับแผงโปรเจกต์แล้วยังเห็นคนเดินส่งของโปรเจกต์ที่เพิ่งจบ; คนที่ไม่ได้เดินยังพิมพ์ที่โต๊ะได้
