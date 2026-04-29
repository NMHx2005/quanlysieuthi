# Supermarket Management System — RESTful API

**Document type:** Project specification (living document)  
**Audience:** Engineering, Cursor AI, reviewers  
**Scope:** Backend API only — **no frontend** in this phase.

---

## 1. Mô tả tổng quan

Hệ thống **Supermarket Management System** là nền tảng quản lý siêu thị tập trung: nhân sự, khách hàng & hội viên, danh mục hàng, sản phẩm, nhà cung cấp, tồn kho, khuyến mãi, bán hàng, thanh toán (tích hợp **PayOS**), báo cáo, nhật ký kiểm toán, và **AI Customer Advisor** (tư vấn/gợi ý qua API — chi tiết triển khai model/gateway nằm trong module tương ứng).

Phiên bản hiện tại tập trung **Full RESTful API** phục vụ web admin, POS/cashier client, mobile app khách hàng, và tích hợp thanh toán — **chưa bao gồm giao diện người dùng** trong repo này.

---

## 2. Mục tiêu dự án

| Mục tiêu | Mô tả |
|----------|--------|
| **API đầy đủ** | Xây dựng **khoảng 80–100 endpoints** (có thể dao động theo tách/ghép resource), bao phủ toàn bộ nghiệp vụ cốt lõi. |
| **RESTful chuẩn** | Resource-oriented URLs, đúng HTTP verbs, status codes nhất quán, versioning **`/api/v1`**. |
| **Tách lớp rõ** | Controller → Service → Repository (Model); business logic tập trung ở Service. |
| **Sẵn sàng mở rộng** | Module hóa; soft delete & audit phục vụ compliance và khôi phục dữ liệu. |
| **Không frontend** | Chưa triển khai UI; tài liệu API (Swagger/OpenAPI) là hợp đồng giao tiếp chính. |

---

## 3. Tech stack chi tiết

### 3.1 Runtime & framework

- **Node.js** (LTS khuyến nghị)
- **Express.js** — HTTP server, middleware pipeline
- **TypeScript** — **strict mode** bắt buộc (`strict`, `noImplicitAny`, `strictNullChecks`, …)

### 3.2 Dữ liệu

- **MongoDB** — database chính (documents, flexible schema cho catalog & audit)
- Driver/ODM: **Mongoose** (khuyến nghị) hoặc native driver — **chọn một và thống nhất**

### 3.3 Validation & API contract

- **Zod** — validate body, query, params; infer type (`z.infer`)
- **Swagger / OpenAPI** — JSDoc (vd. `swagger-jsdoc`) hoặc schema-first; mọi route public cần mô tả endpoint

### 3.4 Bảo mật & auth

- **JWT** (access token; refresh token theo policy dự án)
- **bcrypt** (hoặc tương đương) — hash mật khẩu
- **Helmet**, **CORS** cấu hình theo môi trường
- Phân quyền **RBAC** theo roles (mục 9)

### 3.5 Thanh toán

- **PayOS** — tích hợp thanh toán (QR, trạng thái giao dịch, webhook); lưu mapping order ↔ payment intent

### 3.6 Logging & observability

- **Winston** hoặc **Pino** (chọn một) — structured logging, level theo `NODE_ENV`

### 3.7 AI Customer Advisor

- Tầng API nội bộ gọi **LLM provider** (OpenAI / Azure OpenAI / …) qua service riêng; **không** embed API key ở client; rate limit & logging bắt buộc

### 3.8 Testing & quality (khuyến nghị)

- **Jest** hoặc **Vitest** — unit/integration cho service & critical flows
- Lint: **ESLint** + **Prettier** (theo cấu hình repo)

### 3.9 Response envelope (thống nhất toàn API)

Mọi JSON response nên theo dạng:

```json
{
  "success": true,
  "data": {},
  "message": "optional",
  "error": null
}
```

Lỗi: `success: false`, `message` và/hoặc `error` (không lộ stack trace trong production).

---

## 4. Danh sách module (đã tinh chỉnh)

Mỗi module tương ứng một (hoặc nhiều) route group dưới `/api/v1/...`. Chi tiết endpoint sẽ được bổ sung trong tài liệu OpenAPI hoặc file `docs/` con.

| Module | Trách năng chính |
|--------|------------------|
| **Auth & Users** | Đăng ký/đăng nhập (theo policy), refresh, đổi mật khẩu, profile, quản trị user nội bộ (admin/manager) |
| **Employees** | Hồ sơ nhân viên, ca làm, phân quyền nghiệp vụ siêu thị (gắn với User) |
| **Customers & Membership** | Khách hàng, cấp hội viên, **tích điểm loyalty**, hạng (tier), lịch sử điểm |
| **Categories & Brands** | Danh mục sản phẩm, thương hiệu; cây danh mục nếu có |
| **Products** | SKU, barcode, giá niêm yết, thuộc tính, trạng thái bán, media URL (nếu có) |
| **Suppliers** | NCC, hợp đồng/điều khoản cơ bản, liên hệ, đánh giá (tuỳ scope) |
| **Inventory** | Tồn theo kho/cửa hàng, nhập/xuất/điều chuyển, **cảnh báo tồn**; real-time consistency (mục 5) |
| **Promotions & Discounts** | Chương trình KM, coupon, **áp dụng nhiều tầng** (sản phẩm / danh mục / giỏ / membership), thời gian hiệu lực |
| **Orders & Sales** | Giỏ/tạm, đơn bán, hàng đổi trả (nếu có), **xử lý đồng thời** khi bán |
| **Payments (PayOS)** | Khởi tạo thanh toán PayOS, webhook, đối soát trạng thái, hoàn tiền (theo policy PayOS) |
| **AI Customer Advisor** | Session chat/gợi ý sản phẩm, RAG optional; audit prompt/version |
| **Reports** | Doanh thu, tồn kho, bán chạy, loyalty, xuất filter theo thời gian/chi nhánh |
| **Audit Log** | Ghi nhận thao tác nhạy cảm (user, role, entity, before/after summary) |

---

## 5. Business logic quan trọng (bắt buộc tuân thủ)

### 5.1 Tồn kho thời gian thực

- Mọi thao tác làm thay đổi số lượng tồn (bán, nhập, trả, điều chỉnh) phải đi qua **một luồng service duy nhất** (vd. `InventoryService.adjustStock`).
- Dùng **atomic operations** (MongoDB: session transaction hoặc `findOneAndUpdate` với điều kiện số lượng đủ) để tránh **oversell**.
- Đọc trạng thái tồn cho POS: ưu tiên **số liệu nhất quán sau commit**; cache (nếu có) phải có TTL/invalidate khi nhập-xuất.

### 5.2 Promotion nhiều tầng

- Thứ tự áp dụng phải **định nghĩa rõ** (vd. giảm theo sản phẩm → theo danh mục → mã giảm giá giỏ → điểm hội viên).
- Không double-apply cùng một loại khuyến mãi trừ khi rule cho phép (flag trong schema promotion).
- Snapshot **giá & khuyến mãi đã áp dụng** lên order line tại thời điểm checkout (phục vụ đối soát).

### 5.3 Tích điểm loyalty

- Quy đổi điểm theo **tier** và rule configurable (điểm / VND, trần mỗi giao dịch).
- Cộng điểm **sau khi** thanh toán thành công (hoặc sau khi giao hàng nếu scope bán online — mặc định siêu thị: sau thanh toán).
- Trừ điểm khi đổi quà/hoàn đơn có **idempotency key** để tránh trừ hai lần.

### 5.4 Concurrency khi bán hàng

- Checkout: kiểm tra tồn **ngay trước** khi trừ kho; nếu fail → trả lỗi rõ (vd. `INSUFFICIENT_STOCK`).
- Idempotency cho **tạo payment / hoàn tất đơn** (header hoặc client key) để tránh duplicate order khi retry mạng.

### 5.5 Soft delete

- Entity nghiệp vụ chính (product, customer, promotion, …) dùng **`deletedAt` / `isDeleted`**; query mặc định loại bỏ bản ghi đã xóa mềm.
- Chỉ **Admin/Manager** (theo policy) được khôi phục hoặc xem lịch sử xóa.

### 5.6 Khác

- **Mã đơn/mã giao dịch** unique; timezone **UTC** trong DB, hiển thị theo locale ở client (API nhận ISO 8601).
- **Audit log** cho thay đổi giá, tồn điều chỉnh thủ công, phân quyền, và cấu hình PayOS.

---

## 6. Security

| Yêu cầu | Chi tiết |
|---------|-----------|
| **Transport** | HTTPS production; không gửi secrets trong URL |
| **Auth** | JWT; refresh rotation nếu triển khai refresh token |
| **RBAC** | Middleware kiểm tra role + scope (vd. chỉ thấy chi nhánh được gán) |
| **Input** | Zod trên mọi input; sanitize payload lớn / upload (nếu sau này có multipart) |
| **Rate limiting** | Áp dụng cho auth & AI advisor |
| **Secrets** | `.env`, không commit; PayOS keys chỉ server-side |
| **Webhook PayOS** | Verify chữ ký / secret theo tài liệu PayOS |

---

## 7. Validation, error handling, logging

- **Validation:** Zod; lỗi 422 với chi tiết field trong `error` (format thống nhất).
- **Errors:** Custom error class (`AppError`, …); global error middleware map sang response envelope.
- **Logging:** Structured logs (requestId, userId, route, duration); log mọi lỗi 5xx và webhook PayOS thất bại.

---

## 8. Pagination & filtering

- Hỗ trợ **ít nhất một** kiểu:
  - **Offset:** `page`, `limit` (max limit cấu hình, vd. 100)
  - **Cursor:** `cursor`, `limit` cho danh sách lớn (orders, audit log)
- Filter/sort: query params có tên rõ ràng (`sort`, `order`, `from`, `to`, `branchId`, …)
- Response list nên có meta: `{ items, total?, nextCursor?, page?, limit? }` trong `data`.

---

## 9. API design

### 9.1 RESTful

- Danh từ số nhiều cho resource: `/api/v1/products`, `/api/v1/orders`
- **GET** đọc, **POST** tạo, **PUT/PATCH** cập nhật toàn phần/một phần, **DELETE** xóa mềm hoặc xóa (theo policy)
- Sub-resource hợp lý: `/api/v1/orders/:id/lines`, `/api/v1/inventory/adjustments`

### 9.2 Naming convention

- **kebab-case** trong URL path (chuẩn REST phổ biến)
- **camelCase** trong JSON body/response
- Chuẩn hóa prefix: **`/api/v1`**

### 9.3 Versioning

- Mọi endpoint mới: **`/api/v1/...`**
- Breaking change sau này: `/api/v2` song song với deprecation header hoặc tài liệu

---

## 10. Vai trò (Roles)

| Role | Mô tả ngắn |
|------|------------|
| **Admin** | Toàn quyền cấu hình hệ thống, user, audit, xóa/khôi phục dữ liệu nhạy cảm |
| **Manager** | Quản lý chi nhánh/kho, báo cáo, duyệt điều chỉnh tồn, khuyến mãi |
| **Cashier** | Bán hàng, thanh toán, tra cứu sản phẩm/tồn (theo scope) |
| **Staff** | Nhập hàng nhẹ, cập nhật shelf, không duyệt giảm giá đặc biệt (tuỳ fine-tune policy) |
| **Customer** | Đăng ký app khách, xem đơn, điểm, ưu đãi; không truy cập admin |

Mapping role → permission cụ thể nằm trong code (`permissions.ts` hoặc tương đương) và phải đồng bộ với middleware RBAC.

---

## 11. Gợi ý phân bổ số lượng endpoint (80–100)

Phân bổ mang tính tham chiếu — có thể gộp/tách:

- Auth & Users: ~10–12  
- Employees: ~8–10  
- Customers & Membership: ~10–12  
- Categories & Brands: ~6–8  
- Products: ~10–12  
- Suppliers: ~6–8  
- Inventory: ~12–14  
- Promotions & Discounts: ~10–12  
- Orders & Sales: ~12–14  
- Payments (PayOS): ~6–8  
- AI Customer Advisor: ~4–6  
- Reports: ~6–8  
- Audit Log: ~4–6  

**Tổng:** khoảng **80–100** endpoints (bao gồm list/detail/create/update/delete, actions đặc biệt, webhook).

---

## 12. Tiêu chí hoàn thành giai đoạn API

- [ ] Đủ module và endpoint theo spec; Swagger cập nhật  
- [ ] RBAC cho mọi route nhạy cảm  
- [ ] Luồng bán hàng + tồn kho + PayOS chạy end-to-end trên staging  
- [ ] Test cơ bản cho luồng critical path  
- [ ] `PROJECT_SPEC.md` và rule trong `.cursor/rules/` được team duy trì khi thay đổi nghiệp vụ  

---

*Cập nhật lần cuối: tham chiếu cùng repo rule `express-typescript-rest-api.mdc` và các quy ước TypeScript/Express/MongoDB đã thống nhất.*
