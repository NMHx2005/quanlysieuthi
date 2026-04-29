# Kế hoạch phát triển — Supermarket Management API

**Tham chiếu:** `PROJECT_SPEC.md`  
**Phạm vi:** Hoàn thành **Full REST API** trước, **không frontend**.  
**Nguyên tắc AI Agent:** Mỗi Phase là một đơn vị làm việc có ranh giới rõ (models → services → routes → Swagger), commit nhỏ theo module con.

---

## Tổng quan phụ thuộc giữa các Phase

```mermaid
flowchart LR
  P0[Phase 0] --> P1[Phase 1]
  P1 --> P2[Phase 2]
  P2 --> P3[Phase 3]
  P2 --> P4[Phase 4]
  P3 --> P5[Phase 5]
  P4 --> P5
  P5 --> P6[Phase 6]
  P5 --> P7[Phase 7]
  P2 --> P7
  P3 --> P8[Phase 8]
  P5 --> P8
  P1 --> P8
  P8 --> P9[Phase 9]
```

- **Phase 4** có thể song song **Phase 3** sau khi xong **Phase 2** (cùng không phụ thuộc trực tiếp).  
- **Phase 6** bắt buộc sau **Phase 5** (đơn + thanh toán).  
- **Phase 7** cần **Products/Categories** (đọc catalog); có thể bắt đầu sau Phase 2, nhưng **khuyến nghị** sau Phase 5 để reuse pattern validation/logging.

---

## Phase 0: Project Initialization

### Module / deliverable

- Cấu trúc thư mục layered (`src/config`, `controllers`, `services`, `repositories`, `routes`, `middlewares`, `validators`, `models`, …).
- `package.json`, `tsconfig.json` strict, `.env.example`, `app.ts` / `server.ts`.
- Health check, Swagger skeleton, MongoDB connect, envelope response, logger cơ bản.

### Ưu tiên business logic

- Không có nghiệp vụ domain; chỉ **chuẩn hóa** response `{ success, data, message, error }` và **xử lý lỗi toàn cục**.

### Thứ tự thực hiện (con)

1. Repo layout + scripts `dev` / `build` / `start`.  
2. `env` validation (Zod) + `.env.example`.  
3. Express middleware stack tối thiểu + `GET /api/v1/health`.  
4. Mongoose connection + graceful shutdown.  
5. Swagger UI + spec trống hoặc health.

### Điểm cần chú ý

- **Không** nhét business logic vào `app.ts`.  
- Version API cố định **`/api/v1`** ngay từ đầu.

**Trạng thái hiện tại:** Đã có phần lớn Phase 0 trong repo — chỉ cần duy trì khi thêm cấu hình.

---

## Phase 1: Foundation (Nền tảng)

### Module cần làm

| Thành phần | Nội dung |
|------------|----------|
| **Users & Auth** | Register (policy: customer vs staff), Login, Refresh token, Logout (optional), đổi mật khẩu, profile |
| **RBAC** | Roles: `Admin`, `Manager`, `Cashier`, `Staff`, `Customer` — map sang permission string hoặc bitmask (ưu tiên **string + manifest** cho AI dễ đọc) |
| **Middleware** | `authenticateJWT`, `requireRoles` / `requirePermission`, gắn `requestId` |
| **Validation** | Zod schemas trong `validators/`, middleware `validateBody` / `validateQuery` tái sử dụng |
| **Logging** | Log login thất bại, đổi role (chuẩn bị audit Phase 8) |

### Ưu tiên business logic

- Refresh token **rotation** hoặc **danh sách phiên** trong DB (invalidation khi logout).  
- Phân tách user **nội bộ** vs **customer** (field `userType` hoặc collection phụ — chọn một và giữ trong spec).

### Thứ tự thực hiện

1. **User model** + hash password (bcrypt cost chuẩn).  
2. **JWT access** + **refresh** (lưu refresh token hash trong DB nếu rotation).  
3. **Permission table** (constant file `permissions.ts` + `rolePermissions`).  
4. Middleware auth + RBAC.  
5. Routes: `/auth/*`, `/users/me`, CRUD user (Admin/Manager).  
6. JSDoc Swagger từng route auth.

### Điểm cần chú ý

- **Security:** Không log JWT/payload nhạy cảm; rate limit riêng cho `/auth/login` (có thể tách nhẹ Phase 9 nhưng **endpoint auth phải có sớm**).  
- **Concurrency:** Đăng ký trùng email/phone — unique index Mongo + xử lý lỗi 11000.  
- **Performance:** Index `email`, `phone`.

---

## Phase 2: Core Master Data

### Module cần làm

- **Categories** (cây optional `parentId`), **Brands**.  
- **Products**: CRUD, search/full-text hoặc regex có index, filter (category, brand, price range), **barcode** unique.  
- **Suppliers**: CRUD, liên hệ, trạng thái.

### Ưu tiên business logic

- **Soft delete** cho category/brand/product/supplier (`deletedAt`).  
- **Barcode** unique globally hoặc theo scope (định nghĩa trong spec và enforce index).  
- **Giá niêm yết** là snapshot catalog; giá bán thực tế xử lý ở Order/Promotion (Phase 5).

### Thứ tự thực hiện

1. Brands (đơn giản nhất) → Categories (thêm `parentId` nếu cần).  
2. Products gắn `categoryId`, `brandId`, `supplierId` optional.  
3. Suppliers.  
4. Endpoint search có pagination (**page/limit** hoặc **cursor** thống nhất).  
5. Seed script optional (dev only).

### Điểm cần chú ý

- **Referential integrity:** Xóa mềm category có con → policy (chặn hoặc cascade soft-delete).  
- **Performance:** Compound index cho filter thường dùng (`categoryId` + `isActive`).  
- **Validation:** Giá ≥ 0, SKU/barcode format.

---

## Phase 3: Inventory Management

### Module cần làm

- **Warehouse / Store** (nếu multi-branch): đơn giản hóa **một `branchId` hoặc `locationId`** ngay từ đầu.  
- **Stock** collection: tồn theo `(productId, locationId)`.  
- **Stock movements:** nhập, xuất, điều chỉnh, kiểm kê (từng loại `movementType`).  
- **Low stock:** ngưỡng theo product hoặc per-location; endpoint list cảnh báo.

### Ưu tiên business logic (SPEC **5.1**)

- Mọi thay đổi số lượng qua **một service** (vd. `InventoryService.applyMovement`).  
- **Atomic:** MongoDB **transaction** (multi-document) hoặc **`findOneAndUpdate`** với điều kiện `quantity >= x` để tránh âm kho.  
- Movement **append-only** (audit trail thô); không sửa số lượng trực tiếp trên document movement sau khi commit.

### Thứ tự thực hiện

1. Model `Stock`, `StockMovement`.  
2. Service nhập kho (tăng tồn + ghi movement).  
3. Service xuất / điều chỉnh / kiểm kê.  
4. API list tồn, filter low-stock.  
5. (Optional) BullMQ job quét low-stock gửi notification placeholder.

### Điểm cần chú ý

- **Concurrency hot path:** Hai POS cùng bán — transactional decrement hoặc optimistic retry.  
- **Idempotency:** `clientReferenceId` trên movement để retry an toàn.  
- **Không** trừ tồn trực tiếp từ controller.

---

## Phase 4: Customer & Loyalty

### Module cần làm

- **Customers** (gắn `userId` nếu đã đăng nhập app).  
- **Membership tiers** (Bronze/Silver/…): điều kiện lên hạng (theo chi tiêu hoặc điểm).  
- **Loyalty ledger:** cộng/trừ điểm, **không** overwrite số dư — chỉ **ghi nhận giao dịch điểm** + field `balance` denormalized cập nhật trong transaction.

### Ưu tiên business logic (SPEC **5.3**)

- Quy đổi điểm theo tier (config trong DB hoặc constant versioned).  
- Trừ điểm đổi quà / hoàn đơn cần **idempotency key**.  
- Cộng điểm sau **thanh toán thành công** — Phase 4 có thể **thiết kế API + ledger**, cộng điểm tự động **nối vào Phase 5–6** khi có trạng thái order/payment rõ.

### Thứ tự thực hiện

1. Customer CRUD + link User.  
2. Tier model + gán customer vào tier.  
3. Loyalty transaction schema + service `earn` / `redeem` (nội bộ).  
4. Endpoints tra cứu điểm, lịch sử (pagination).  
5. (Stub) hook `onOrderPaid` — implement body ở Phase 5–6.

### Điểm cần chú ý

- **Race:** Hai request cùng `redeem` — transaction + điều kiện `balance >= amount`.  
- **Precision:** Điểm là số nguyên hoặc decimal có quy ước làm tròn một nơi duy nhất.

---

## Phase 5: Business Logic (Orders + Promotions + Loyalty wiring)

### Module cần làm

- **Promotions:** rule engine (sản phẩm, danh mục, giỏ, coupon, membership).  
- **Orders:** cart draft → checkout → **paid / cancelled**; tách **POS** vs **online** (field `channel`).  
- **Snapshot:** line item lưu **giá, discount từng dòng, promotion applied ids** tại thời điểm checkout (SPEC **5.2**).

### Ưu tiên business logic

1. **Áp dụng promotion nhiều tầng** — thứ tự cố định trong code + config (vd. product → category → cart → membership).  
2. **Checkout:** kiểm tra tồn **ngay trước** khi trừ kho; **idempotency** `Idempotency-Key` header cho create order/payment intent.  
3. **Loyalty:** gọi `earnPoints` khi order chuyển sang trạng thái phù hợp (sau payment — thường gọi từ Phase 6 webhook hoặc sync job).

### Thứ tự thực hiện

1. Promotion CRUD + schema rule (đơn giản trước: % giảm theo product/category).  
2. `PromotionEngine.evaluate(cart, customer, context)` — pure function + unit test.  
3. Order + OrderLine models; flow tạo đơn từ cart.  
4. Tích hợp trừ kho trong **cùng transaction** với tạo đơn **hoặc** bước `confirm` — quyết định sớm và nhất quán (SPEC tránh oversell).  
5. Return / exchange (optional, scope nhỏ sau).

### Điểm cần chú ý

- **Concurrency:** oversell — reuse Phase 3 atomic patterns.  
- **Performance:** không `evaluate` promotion N+1 — batch load products/rules.  
- **Tách “quote” vs “commit”:** endpoint **preview** giá/KM không ghi DB; **checkout** mới ghi.

---

## Phase 6: Payment Integration (PayOS)

### Module cần làm

- Tạo **payment link / QR** qua `@payos/node`.  
- **Webhook:** verify chữ ký, idempotent xử lý theo `orderCode` / reference PayOS.  
- **Transaction history** (lưu raw payload tối thiểu + mapped status).  
- Cập nhật **order status** → kích **loyalty earn** (nếu policy “sau thanh toán”).

### Ưu tiên business logic

- Webhook **at-least-once** — lưu `eventId` đã xử lý hoặc upsert idempotent.  
- Không tin client về trạng thái thanh toán; chỉ tin PayOS + DB.

### Thứ tự thực hiện

1. Env PayOS + client wrapper trong `payments/`.  
2. Endpoint `POST /orders/:id/payments` (tạo PayOS request).  
3. `POST /webhooks/payos` (public, secured by signature).  
4. Đồng bộ order `paid` → queue/event loyalty (optional BullMQ).  
5. Admin list transactions / reconcile.

### Điểm cần chú ý

- **Security:** Raw body cho webhook nếu verify signature (Express `express.raw` chỉ route webhook).  
- **TLS & secret:** chỉ server-side.  
- **Testing:** mock PayOS trong integration test.

---

## Phase 7: AI Feature (Customer Advisor)

### Module cần làm

- Service LLM (OpenAI hoặc Anthropic) + LangChain optional (chain, prompt template).  
- Endpoints: **chat session**, **product QA**, **recommend** (input: preferences / cart context).  
- Giới hạn context: chỉ inject **product fields** cần thiết (tránh leak PII).

### Ưu tiên business logic

- Rate limit riêng + max token; timeout.  
- Không expose API keys; log **metadata** không log full prompt nếu có PII.

### Thứ tự thực hiện

1. `ai/config` + provider abstraction (`AiProvider` interface).  
2. Endpoint đơn giản `POST /ai/chat` (staff/customer role khác context).  
3. Tool/function calling optional để gọi **search product** internal API.  
4. Swagger + ví dụ request/response.

### Điểm cần chú ý

- **Cost:** cache embedding/query nếu RAG sau này.  
- **Hallucination:** disclaimer trong response hoặc chỉ recommend ID từ kết quả search thực.

---

## Phase 8: Advanced Features

### Module cần làm

- **Employees:** hồ sơ, gắn User, phòng ban/cửa hàng.  
- **Shifts:** ca làm, check-in/out (đơn giản: record time range).  
- **Reports:** doanh thu, bán chạy, tồn, loyalty — aggregation Mongo **aggregation pipeline** + export JSON (CSV sau).  
- **Audit log:** middleware hoặc service decorator ghi `actor`, `action`, `entity`, `diff` summary.

### Ưu tiên business logic

- Audit cho: đổi giá, điều chỉnh tồn, role, promotion, PayOS override.  
- Reports: filter `branchId`, `from`/`to` UTC, timezone note trong doc.

### Thứ tự thực hiện

1. Employee + Shift (phụ thuộc User từ Phase 1).  
2. Audit middleware + `AuditLog` model.  
3. Report endpoints (read-only, Manager/Admin).  
4. BullMQ cho report nặng (optional).

### Điểm cần chú ý

- **Performance:** aggregation có index theo `createdAt`, `branchId`.  
- **Volume:** audit có thể partition theo tháng hoặc TTL (policy).

---

## Phase 9: Polish & Production Ready

### Module / hạng mục

| Hạng mục | Ghi chú |
|----------|---------|
| **Rate limiting / Security** | Đã có một phần — **tinh chỉnh** theo route (auth, AI, webhook); helmet/CORS theo môi trường production |
| **Swagger** | Phủ **toàn bộ** endpoint công khai; schema components tái sử dụng |
| **Validation** | Rà soát **100%** route có Zod; response type nhất quán |
| **Docker** | `Dockerfile` multi-stage, `docker-compose` (API + MongoDB + Redis) |
| **Testing** | Jest + Supertest: auth, inventory concurrency (ít nhất mock), order checkout happy path, PayOS webhook mock |

### Ưu tiên business logic

- Không thêm feature mới trừ bugfix; tập trung **độ tin cậy** và **tài liệu**.

### Thứ tự thực hiện

1. ESLint + Prettier + pre-commit optional.  
2. Hoàn thiện Swagger + export `openapi.json` optional.  
3. Docker compose local prod-like.  
4. Test matrix cho module chính (bảng trong `TESTING.md` optional).  
5. `npm audit` / fix mức moderate trở lên khi khả thi.

### Điểm cần chú ý

- **Secrets:** không bake vào image; dùng env runtime.  
- **Health:** readiness = Mongo + Redis (nếu dùng queue) cho orchestrator.

---

## Gợi ý triển khai với AI Agent (Cursor)

1. **Một Phase / một nhánh** hoặc một loạt PR nhỏ theo “Thứ tự thực hiện”.  
2. Mỗi prompt Agent: kèm **file spec** (`PROJECT_SPEC.md`) + **phase hiện tại** (section trong file này).  
3. Sau mỗi module: cập nhật **Swagger** + **smoke test** thủ công hoặc Supertest.  
4. Giữ **promotion engine** và **inventory** là hai chỗ cần **review kỹ** (logic + test).

---

## Checklist hoàn thành toàn dự án (nhắc lại)

- [ ] ~80–100 endpoints theo `PROJECT_SPEC`  
- [ ] RBAC đầy đủ route nhạy cảm  
- [ ] Tồn kho + bán hàng không oversell  
- [ ] PayOS webhook idempotent + order/loyalty nhất quán  
- [ ] Docker + test cốt lõi passing  

*Tài liệu này có thể chỉnh số thứ tự nhỏ trong Phase 4/5 nếu team muốn “Orders trước Loyalty earn” — miễn là ledger và idempotency được thiết kế trước khi nối thanh toán.*
