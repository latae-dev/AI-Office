# AI Office — คู่มือติดตั้งและใช้งานจริง

เอกสารนี้อธิบายขั้นตอนตั้งค่า AI Office สำหรับใช้งานจริง (production) และการพัฒนาในเครื่อง (development)

---

## สิ่งที่ต้องมี

| รายการ | ขั้นต่ำที่แนะนำ |
|--------|----------------|
| Node.js | 20 LTS ขึ้นไป |
| npm | 10 ขึ้นไป (มากับ Node.js) |
| PostgreSQL | 16 (ใช้ Docker ใน dev หรือ managed DB ใน production) |
| Docker Desktop | จำเป็นเฉพาะถ้ารัน PostgreSQL ผ่าน `docker compose` |
| LLM API | OpenAI-compatible endpoint (เช่น OpenAI, Azure OpenAI, local gateway) |

---

## 1. ติดตั้งโปรเจกต์

```bash
git clone <repository-url>
cd AI-Office
npm install
```

คำสั่ง `npm install` จะรัน `prisma generate` อัตโนมัติผ่าน `postinstall`

---

## 2. ตั้งค่า Environment

```bash
cp .env.example .env
```

แก้ไขไฟล์ `.env` ตามสภาพแวดล้อมของคุณ

### 2.1 ฐานข้อมูล (PostgreSQL)

| ตัวแปร | คำอธิบาย | ตัวอย่าง |
|--------|----------|----------|
| `DATABASE_URL` | Connection string สำหรับ Prisma | `postgresql://user:pass@host:5432/dbname` |
| `POSTGRES_USER` | ใช้กับ Docker Compose เท่านั้น | `aioffice` |
| `POSTGRES_PASSWORD` | รหัสผ่าน PostgreSQL ใน Docker | ตั้งให้แข็งแรงใน production |
| `POSTGRES_DB` | ชื่อฐานข้อมูล | `aioffice` |
| `POSTGRES_PORT` | พอร์ตที่ map ออกมาจาก Docker | `5432` |

**Development (Docker ในเครื่อง):**

```env
DATABASE_URL=postgresql://aioffice:aioffice@localhost:5432/aioffice
POSTGRES_USER=aioffice
POSTGRES_PASSWORD=aioffice
POSTGRES_DB=aioffice
POSTGRES_PORT=5432
```

**Production (managed PostgreSQL เช่น RDS, Supabase, Neon):**

```env
DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<database>?sslmode=require
```

> อย่า commit ไฟล์ `.env` ขึ้น Git — ใช้ secret manager หรือ environment variables ของ hosting platform แทน

### 2.2 LLM (ใช้งานจริง)

สำหรับใช้งานจริง ตั้งค่าให้เรียก LLM ภายนอก:

```env
LLM_MOCK_MODE=false
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=sk-...
LLM_MODEL=gpt-4o-mini
LLM_TIMEOUT_MS=110000
LLM_MAX_TOKENS=4096
```

| ตัวแปร | คำอธิบาย |
|--------|----------|
| `LLM_MOCK_MODE` | `false` = เรียก LLM จริง, `true` = ใช้ mock (ไม่เรียก API ภายนอก) |
| `LLM_BASE_URL` | Base URL แบบ OpenAI-compatible (ลงท้ายด้วย `/v1`) |
| `LLM_API_KEY` | API key ของผู้ให้บริการ LLM |
| `LLM_MODEL` | ชื่อ model ที่ endpoint รองรับ |
| `LLM_TIMEOUT_MS` | timeout ต่อ request (1,000–115,000 ms) |
| `LLM_MAX_TOKENS` | จำกัด token ต่อ response (256–32,768) |

**ตัวอย่าง provider อื่น:**

```env
# Azure OpenAI (ปรับ URL ตาม resource ของคุณ)
LLM_BASE_URL=https://<resource>.openai.azure.com/openai/deployments/<deployment>/v1
LLM_API_KEY=<azure-api-key>
LLM_MODEL=<deployment-name>

# Local gateway (เช่น LiteLLM, Ollama proxy)
LLM_BASE_URL=http://localhost:8080/v1
LLM_API_KEY=local-key
LLM_MODEL=llama3
```

### 2.3 Mock mode (ทดสอบโดยไม่ใช้ LLM จริง)

ใช้เมื่อต้องการทด workflow โดยไม่เสียค่า API:

```env
LLM_MOCK_MODE=true
LLM_MOCK_DELAY_MS=1200
```

> Mock mode ไม่ต้องใส่ `LLM_API_KEY` — ระบบจะสร้าง artifact แบบ deterministic ตาม role ของ agent

---

## 3. ตั้งค่าฐานข้อมูล

### 3.1 Development — รัน PostgreSQL ด้วย Docker

```bash
npm run db:up
```

ตรวจสอบว่า container พร้อม:

```bash
docker compose ps
```

### 3.2 Migration และ Seed

**Development (ครั้งแรกหรือเมื่อ schema เปลี่ยน):**

```bash
npm run db:migrate
npm run db:seed
```

**Production (deploy ครั้งแรกหรือหลัง deploy schema ใหม่):**

```bash
npx prisma migrate deploy
npx prisma db seed
```

Seed จะสร้าง agent 6 คนคงที่:

| Agent | Role |
|-------|------|
| Nova | Product Manager |
| Lumen | UX/UI Designer |
| Atlas | Architect |
| Pixel | Frontend Developer |
| Nexus | Backend Developer |
| Quest | QA Tester |

> `db seed` ใช้ `upsert` ตาม role — รันซ้ำได้โดยไม่สร้าง agent ซ้ำ

---

## 4. รันแอป

### Development

```bash
npm run dev
```

เปิด [http://localhost:3000](http://localhost:3000)

### Production

```bash
npm run build
npm run start
```

แอปจะ listen ที่พอร์ต `3000` (หรือตาม `PORT` ของ platform)

---

## 5. ตรวจสอบว่าพร้อมใช้งาน

### 5.1 Health check ผ่าน API

```bash
curl http://localhost:3000/api/office
```

ผลลัพธ์ที่คาดหวัง:

- `agents` มี 6 คน สถานะ `IDLE`
- `llmConfigured: true`
- `llmMode: "remote"` (ใช้ LLM จริง) หรือ `"mock"` (mock mode)

### 5.2 ทดสอบ workflow ครบวงจร

1. เปิดหน้าเว็บ → สร้างโปรเจกต์ใหม่
2. ระบบจะจ่ายงานอัตโนมัติขณะหน้า Office เปิดอยู่ ตามลำดับ:
   **PM → UX → Architect → Frontend + Backend → QA**
3. เมื่อ agent ส่งงาน ให้เปิดคิวตรวจผลงานแล้วเลือก:
   - **อนุมัติและส่งต่อ** — ระบบจึงเลื่อน stage และสร้างงานถัดไป
   - **ขอแก้ไข** — ต้องระบุ feedback; ระบบสร้าง revision ให้ agent เดิม
4. Frontend และ Backend อนุมัติแยกกันได้ แต่ QA จะเริ่มเมื่อทั้งสองชิ้นผ่านแล้ว
5. ถ้า QA รายงาน `FAIL` ให้ยอมรับผลเพื่อส่งกลับ developer ที่เกี่ยวข้อง หรือขอให้ QA แก้รายงาน
6. โปรเจกต์เป็น `DONE` เฉพาะเมื่อ QA รายงาน `PASS` และผู้ควบคุมอนุมัติ

Artifact ทุก revision และผลตัดสินถูกเก็บไว้ในประวัติ โดย downstream prompt, preview และ ZIP ใช้เฉพาะ revision ที่อนุมัติแล้ว การอนุมัติเป็นแบบ single trusted operator; ระบบยังไม่มีบัญชีผู้ใช้หรือชื่อผู้อนุมัติ

### 5.3 รัน test

```bash
npm test
npm run lint
```

---

## 6. Deploy Production

### 6.1 Checklist ก่อน deploy

- [ ] ตั้ง `LLM_MOCK_MODE=false` และใส่ `LLM_API_KEY` ที่ถูกต้อง
- [ ] ใช้ `DATABASE_URL` ของ PostgreSQL production (SSL เปิด)
- [ ] รัน `npx prisma migrate deploy` บน production DB
- [ ] รัน `npx prisma db seed` ครั้งแรก (ถ้ายังไม่มี agent)
- [ ] ตั้ง environment variables ผ่าน hosting platform (ไม่ใช้ไฟล์ `.env` ใน repo)
- [ ] ตั้ง `NODE_ENV=production`

### 6.2 ตัวอย่าง deploy บน VPS (Node.js)

```bash
# บนเซิร์ฟเวอร์
git pull
npm ci
npx prisma migrate deploy
npx prisma db seed   # ครั้งแรกเท่านั้น
npm run build
npm run start
```

แนะนำใช้ process manager เช่น **PM2** หรือ **systemd** และ reverse proxy (Nginx/Caddy) ด้านหน้า

### 6.3 ตัวอย่าง deploy บน Vercel / Railway / Render

1. เชื่อม Git repository
2. ตั้ง build command: `npm run build` (หรือ `prisma generate && next build`)
3. ตั้ง start command: `npm run start`
4. เพิ่ม environment variables ทั้งหมดจาก `.env.example`
5. ใช้ PostgreSQL add-on หรือ external DB แล้วใส่ `DATABASE_URL`
6. หลัง deploy รัน migration:

```bash
npx prisma migrate deploy
npx prisma db seed
```

> Route `/api/runs` ใช้ `maxDuration = 120` วินาที — ตรวจสอบ timeout limit ของ hosting platform ให้รองรับ LLM call ที่อาจใช้เวลานาน

---

## 7. การใช้งานหลังติดตั้ง

### สร้างโปรเจกต์

- เปิดหน้าแรก → กด **สร้างภารกิจ** หรือใช้แผง **โปรเจกต์** มุมซ้ายล่าง
- กรอกชื่อและคำอธิบายโปรเจกต์ → ระบบสร้าง task ตาม workflow อัตโนมัติ

### รัน agent

- คลิก agent ในห้อง 3D หรือจากรายชื่อทีม
- กดรันงาน — agent จะเรียก LLM และบันทึก artifact ลง PostgreSQL
- เมื่องานสำเร็จ agent จะเดินส่งงานให้ agent ถัดไป (handoff animation)

### ภาษา

- รองรับไทย (default) และอังกฤษ
- สลับภาษาได้จาก UI — เก็บใน cookie `aioffice_locale`

---

## 8. คำสั่งที่ใช้บ่อย

| คำสั่ง | คำอธิบาย |
|--------|----------|
| `npm run dev` | รัน development server |
| `npm run build` | build สำหรับ production |
| `npm run start` | รัน production server |
| `npm run db:up` | เปิด PostgreSQL (Docker) |
| `npm run db:migrate` | รัน migration (dev) |
| `npm run db:seed` | seed agent 6 คน |
| `npm run db:studio` | เปิด Prisma Studio ดูข้อมูล |
| `npm test` | รัน unit tests |
| `npm run lint` | ตรวจ ESLint |

---

## 9. การดูแลข้อมูล

### ล้างข้อมูลโปรเจกต์/งาน (คง agent ไว้)

```sql
DELETE FROM "AgentRun";
DELETE FROM "Artifact";
DELETE FROM "Task";
DELETE FROM "Project";
UPDATE "Agent" SET status = 'IDLE', "currentTaskId" = NULL;
```

รันผ่าน Prisma Studio (`npm run db:studio`) หรือ client PostgreSQL ที่เชื่อม production DB

### Backup

- backup PostgreSQL ตามรอบขององค์กร (pg_dump, snapshot ของ managed DB)
- อย่า backup ไฟล์ `.env` ไปที่ที่ public

---

## 10. แก้ปัญหาเบื้องต้น

| อาการ | วิธีแก้ |
|-------|---------|
| `LLM_NOT_CONFIGURED` / ปุ่มรัน agent ไม่ทำงาน | ตรวจ `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` และ `LLM_MOCK_MODE=false` |
| เชื่อม DB ไม่ได้ | ตรวจ `DATABASE_URL`, Docker รันอยู่ (`npm run db:up`), firewall/port |
| Migration ล้มเหลว | ตรวจว่า DB ว่างหรือ state ตรงกับ migration; ใช้ `prisma migrate deploy` ใน production |
| Agent run ค้าง | ระบบ recover run ค้างเกิน 5 นาทีอัตโนมัติ — รีเฟรชหน้าเว็บ |
| กดอนุมัติแล้วแจ้งว่ารายการถูกตัดสิน | SSE อาจอัปเดตช้ากว่าการกดซ้ำ ให้รอข้อมูลล่าสุดหรือรีเฟรชหน้าเว็บ |
| Workflow ไม่เดินต่อ | ตรวจคิวรออนุมัติ และเปิดหน้า Office ไว้เพื่อให้ auto-dispatch ทำงาน |
| หน้า 3D ช้า | ใช้ browser ที่รองรับ WebGL; ลองปิด reduced-motion ใน OS settings |
| Mock mode ยังเปิดอยู่ | ตั้ง `LLM_MOCK_MODE=false` แล้ว restart server |

---

## 11. ข้อจำกัดด้านความปลอดภัย (production)

แอปนี้ **ยังไม่มี authentication / authorization** — อย่า expose ต่อ public internet โดยตรงถ้าไม่มีชั้นป้องกันเพิ่ม เช่น:

- VPN หรือ internal network เท่านั้น
- Reverse proxy + Basic Auth / SSO
- IP allowlist
- Rate limiting ที่ gateway สำหรับ `/api/runs` และ `/api/approvals/*`

API key ของ LLM เก็บฝั่ง server เท่านั้น — ไม่ส่งไป client

---

## 12. โครงสร้าง env สรุป (production)

```env
# Database
DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<db>?sslmode=require

# LLM (real)
LLM_MOCK_MODE=false
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=<secret>
LLM_MODEL=gpt-4o-mini
LLM_TIMEOUT_MS=110000
LLM_MAX_TOKENS=4096

# Runtime
NODE_ENV=production
```

---

## อ้างอิงเพิ่มเติม

- [README.md](./README.md) — ภาพรวมโปรเจกต์แบบสั้น
- [.env.example](./.env.example) — template ตัวแปร environment ทั้งหมด
