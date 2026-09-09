---
name: Warm Office 3D
overview: เปลี่ยนฉาก 3D จาก command center โทนมืดเป็นออฟฟิศอบอุ่น (ไม้, หน้าต่าง, ต้นไม้) และเพิ่มอุปกรณ์ตาม role ให้ agent แบบ capsule โดยคงตำแหน่งโต๊ะและ handoff เดิม
todos:
  - id: lighting-canvas
    content: ปรับ lighting / background / fog ใน office-canvas เป็นโทนอุ่น ลบ Stars
    status: completed
  - id: office-room
    content: "แทน office-room: พื้นไม้ ผนังอุ่น หน้าต่าง ต้นไม้ โคมเพดาน"
    status: completed
  - id: meeting-table
    content: แทน holographic-core เป็นโต๊ะประชุมกลมไม้
    status: completed
  - id: pipeline-desks-props
    content: พายพิพลายน์ pipeline ให้เข้าออฟฟิศ; โต๊ะไม้+เก้าอี้+อุปกรณ์ตาม role; เส้น handoff โทนอำพัน
    status: completed
isProject: false
---

# Warm office 3D + role props

ปรับฉาก 3D จาก command center โทนมืดเป็นออฟฟิศอบอุ่นที่อ่านเป็นห้องทำงานจริง โดยคงตำแหน่งโต๊ะ 6 จุดและ animation เดินส่งงานเดิม Agent ยังเป็น capsule แต่มีอุปกรณ์ตาม role

HUD 2D (แผงโปรเจกต์/agent/top bar) **ไม่เปลี่ยน** — ยังเป็นกระจกโทน cyan ทับบนฉาก

## สถานะปัจจุบัน

Primitive ล้วนใน [`src/components/office/`](src/components/office/): พื้นดำกริด cyan, ผนังมืด, ดาว, holographic core, pipeline หกเหลี่ยมเรืองแสง, โต๊ะโลหะ, agent แคปซูลหัวกลม+เสาอากาศสถานะ

ตำแหน่งโต๊ะคงไว้ (handoff ผูก `deskX`/`deskZ`):

- Nova `-6,-4` · Lumen `6,-4` · Atlas `0,-1.5` · Pixel `-6,2.5` · Nexus `6,2.5` · Quest `0,5`

## ทิศทางภาพ

**ห้อง:** พื้นไม้, ผนังครีม/เทาอุ่น, หน้าต่างแสงกลางวันด้านหลัง, ต้นไม้มุมห้อง, โคมไฟเพดานนุ่ม, โต๊ะประชุมกลางแทน holographic core

**โต๊ะแต่ละคน:** ท็อปไม้ + ขาเหล็กบาง ๆ + จอ + เก้าอี้ primitive — วงแหวนสถานะรอบฐานยังอยู่แต่โทนอุ่นกว่า

**Agent:** ตัวแคปซูลเดิม (เดิน/ขา/packet/label) + prop ตาม role ที่ยึดกับ `bodyRef` เพื่อเดินไปด้วย

```mermaid
flowchart TB
  canvas[office-canvas lighting sky]
  room[office-room floor walls windows plants]
  table[meeting-table replaces holographic-core]
  desks[agent-station wood desk plus props]
  pipeline[workflow-pipeline wood inlay]
  canvas --> room
  canvas --> table
  canvas --> desks
  canvas --> pipeline
```

## งานที่จะทำ

### 1. แสงและบรรยากาศ — [`office-canvas.tsx`](src/components/office/office-canvas.tsx)

- พื้นหลัง `#c9d6e4` / fog อ่อนแทน `#02040c` + ลบ `Stars`
- แสง: ambient อุ่น, directional เหมือนแสงหน้าต่าง (ขาว-ครีม), ลด cyan point lights
- กล้อง/Orbit เดิม ไม่แตะ handoff camera

### 2. ห้อง — [`office-room.tsx`](src/components/office/office-room.tsx)

แทนกริด neon / ผนังเรืองแสง / ceiling rails ด้วย:

- พื้นไม้ (plane + เส้นไม้ซ้ำแบบแผ่น)
- ผนังทึบโทนอุ่น, หน้าต่าง 3 ช่องผนังหลัง + แผงกระจก emissive อ่อน (ฟ้าวัน)
- พรมหรือวงกลมไม้รอบโต๊ะกลาง (แทน torus cyan)
- ต้นไม้ primitive มุมห้อง (กระถาง + ทรงกลม/กรวยใบไม้)
- โคมเพดานเล็ก ๆ แทนราง neon

### 3. โต๊ะประชุมกลาง — แทน holographic core

แปลง [`holographic-core.tsx`](src/components/office/holographic-core.tsx) เป็นโต๊ะประชุมกลม (ไม้ + ขา) หรือไฟล์ใหม่ `meeting-table.tsx` แล้วสลับใน canvas — ตำแหน่งเดิม `[0, 0, -7.8]` ไม่บังเส้นเดิน

### 4. Pipeline — [`workflow-pipeline.tsx`](src/components/office/workflow-pipeline.tsx)

คง logic `STAGE_ORDER` / สี stage แต่เปลี่ยนแท่นโลหะเรืองแสงเป็นแผ่นไม้บนพื้น + หมุดกลมเล็ก + label Html เดิม เพื่อให้อ่าน workflow ได้โดยไม่ดู sci-fi

### 5. โต๊ะ + agent props — [`agent-station.tsx`](src/components/office/agent-station.tsx)

- โต๊ะ: ท็อปไม้ `#8b5a3c`, ขา `#4a5568`, จอยังเรืองเมื่อ `WORKING`
- เก้าอี้: เบาะ + พนักบาง ๆ หลังตัว agent
- วงแหวนเลือก/hover ใช้ accent ของ role ต่อ (อ่านสถานะได้)
- Prop ตาม role (primitive, ยึด `bodyRef`):

| Role | Prop |
|------|------|
| PM | แท็บเล็ตแบน |
| UX | สไตลัส + สี่เหลี่ยมสีเล็ก 3 อัน |
| Architect | กล่อง isometric / บลูปริ้นท์ |
| Frontend | จอเล็กพิเศษหรือหน้าต่างโค้ด |
| Backend | กล่องแร็คบาง ๆ |
| QA | คลิปบอร์ด / แว่นขยายวงแหวน |

Animation เดินส่งงาน / ขา / packet **ไม่แก้ logic** — แค่ให้ prop ตามตัว

### 6. เส้น handoff — [`handoff-path.tsx`](src/components/office/handoff-path.tsx)

เปลี่ยนสีเส้นจาก cyan เป็นอำพันอุ่น (`#d97706`) ให้ตัดกับพื้นไม้

## นอกขอบเขต

- ไม่เปลี่ยน workflow, API, seed, ตำแหน่งโต๊ะ
- ไม่ใส่โมเดล GLTF / texture ไฟล์ใหญ่ (ยังใช้ geometry + material)
- ไม่รีดีไซน์ HUD 2D ในรอบนี้

## ตรวจ

หลังเปลี่ยน: เปิดหน้าออฟฟิศ, คลิก agent, มุมกล้อง Overview/Workflow/Agent, สร้างโปรเจกต์แล้วรัน PM ให้เห็นเดินส่งงานบนพื้นไม้
