/* 
سأصمم عملية إنشاء الطلب في `POST /orders` على عدة مراحل واضحة، بحيث تكون آمنة، قابلة للتوسع، وتمنع مشاكل مثل تكرار الطلب أو خصم المخزون بشكل خاطئ.

### 1. Authentication

في البداية، أتحقق من هوية المستخدم باستخدام رمز المصادقة، مثل JWT أو Session Token.

إذا كان الرمز غير موجود أو غير صالح، يعيد النظام:


401 Unauthorized


بعد نجاح المصادقة، أستخدم رقم المستخدم المستخرج من الرمز لإنشاء الطلب، ولا أعتمد على `userId` يتم إرساله مباشرة من العميل.

### 2. Validation

أتحقق من البيانات المرسلة قبل تنفيذ أي عملية:

* يجب أن يكون `productId` موجودًا ومن نوع رقم صحيح.
* يجب أن تكون `quantity` رقمًا صحيحًا وأكبر من صفر.
* يمكن وضع حد أقصى للكمية لمنع الطلبات غير المنطقية.
* يجب التأكد من وجود المنتج وأنه متاح للبيع.

إذا كانت البيانات غير صحيحة، يعيد النظام:


400 Bad Request


أما إذا لم يكن المنتج موجودًا، فيعيد:


404 Not Found


### 3. Duplicate Requests

لمنع إنشاء الطلب مرتين عند ضغط المستخدم على زر الشراء أكثر من مرة أو عند إعادة إرسال الطلب بسبب مشكلة في الشبكة، أستخدم `Idempotency Key`.

يرسل العميل قيمة فريدة في الـ header، مثل:


Idempotency-Key: unique-request-id


يتم حفظ هذا المفتاح مع الطلب. إذا وصل طلب آخر بالمفتاح نفسه، لا يتم إنشاء طلب جديد، بل يتم إرجاع نتيجة الطلب السابق.

كما يجب وضع قيد `UNIQUE` على المفتاح داخل قاعدة البيانات لمنع التكرار حتى عند وصول طلبين في اللحظة نفسها.

### 4. Database Transaction

أبدأ Database Transaction لضمان تنفيذ العمليات المرتبطة بقاعدة البيانات كوحدة واحدة.

داخل الـ transaction أقوم بالخطوات التالية:

1. قراءة المنتج وسعره الحالي من قاعدة البيانات.
2. التأكد من أن المخزون كافٍ.
3. حجز أو خصم الكمية المطلوبة بطريقة آمنة.
4. إنشاء الطلب بحالة مثل `pending_payment`.
5. إنشاء سجل خاص بعناصر الطلب يحتوي على السعر وقت الشراء والكمية.

لا يجب الاعتماد على السعر الذي يرسله المستخدم، بل يتم أخذ السعر دائمًا من قاعدة البيانات.

إذا فشلت أي خطوة، يتم تنفيذ `rollback` حتى لا يتم إنشاء طلب دون تحديث المخزون أو يتم خصم المخزون دون إنشاء الطلب.

### 5. Inventory Update

يجب تحديث المخزون بطريقة تمنع قيام مستخدمين بشراء آخر قطعة في الوقت نفسه.

يمكن تنفيذ تحديث ذري بشرط أن تكون الكمية المتاحة كافية، مثل:


Update inventory only if available quantity >= requested quantity


إذا لم يتم تحديث أي صف، فهذا يعني أن المخزون غير كافٍ، ويعيد النظام:


409 Conflict


من الأفضل في الأنظمة التي تحتوي على عمليات دفع خارجية حجز المخزون مؤقتًا بدل خصمه نهائيًا. إذا نجح الدفع، يتم تأكيد الخصم. وإذا فشل الدفع أو انتهت مدة الحجز، تتم إعادة الكمية إلى المخزون.

### 6. Payment Processing

معالجة الدفع تتم باستخدام مزود دفع خارجي، لذلك لا يجب الاحتفاظ بـ Database Transaction مفتوحة أثناء انتظار استجابة مزود الدفع.

التصميم الأفضل يكون كالتالي:

1. إنشاء الطلب بحالة `pending_payment`.
2. حجز المخزون.
3. إنهاء Database Transaction.
4. إنشاء عملية دفع لدى مزود الدفع باستخدام معرف فريد للطلب.
5. انتظار نتيجة الدفع أو استقبال Webhook من مزود الدفع.
6. عند نجاح الدفع، تحديث حالة الطلب إلى `paid` أو `confirmed`.
7. عند فشل الدفع، تحديث الطلب إلى `payment_failed` وإلغاء حجز المخزون.

يجب أيضًا استخدام Idempotency Key عند التواصل مع مزود الدفع حتى لا يتم خصم المبلغ مرتين إذا تمت إعادة المحاولة.

لا أعتمد فقط على استجابة المتصفح لتأكيد الدفع، بل أتحقق من Webhook موقع رقميًا من مزود الدفع.

### 7. Error Handling

أستخدم معالجة مركزية للأخطاء وأعيد Status Codes واضحة، مثل:

* `400 Bad Request`: البيانات غير صحيحة.
* `401 Unauthorized`: المستخدم غير مسجل أو رمز المصادقة غير صالح.
* `404 Not Found`: المنتج غير موجود.
* `409 Conflict`: المخزون غير كافٍ أو الطلب مكرر.
* `402 Payment Required` أو حالة مناسبة: فشل الدفع.
* `500 Internal Server Error`: خطأ غير متوقع داخل النظام.
* `503 Service Unavailable`: خدمة الدفع غير متاحة مؤقتًا.

يجب ألا يتم إرسال تفاصيل تقنية حساسة للمستخدم. يتم تسجيل التفاصيل الكاملة في logs مع `requestId` أو `orderId` لتسهيل تتبع المشكلة.

### 8. Final Response

إذا تم إنشاء الطلب وبدء عملية الدفع بنجاح، يمكن أن يعيد الـ API نتيجة مثل:


{
  "orderId": 1250,
  "status": "pending_payment",
  "productId": 10,
  "quantity": 2,
  "totalAmount": 200,
  "paymentUrl": "..."
}


إذا كان الدفع فوريًا وتم تأكيده، يمكن أن تكون الحالة:


{
  "orderId": 1250,
  "status": "confirmed",
  "totalAmount": 200
}


بهذا التصميم نضمن صحة البيانات، منع الطلبات المكررة، حماية المخزون من مشاكل التزامن، عدم خصم المبلغ مرتين، ومعالجة الأخطاء بطريقة واضحة وآمنة.







I would design the `POST /orders` process in several clear stages to make it secure, reliable, and scalable.

### 1. Authentication

First, I would verify the user’s identity using an authentication token such as a JWT or session token.

If the token is missing or invalid, the API should return:


401 Unauthorized


After successful authentication, I would use the user ID extracted from the token. I would not trust a `userId` sent directly by the client.

### 2. Validation

Before performing any business operation, I would validate the request body:

* `productId` must exist and be a valid integer.
* `quantity` must be a positive integer.
* A maximum quantity limit can be applied.
* The product must exist and be available for sale.

If the input is invalid, the API should return:


400 Bad Request


If the product does not exist, it should return:


404 Not Found


### 3. Duplicate Requests

To prevent duplicate orders when the user clicks the purchase button more than once or when the client retries after a network issue, I would use an `Idempotency-Key`.

The client sends a unique value in the request header:


Idempotency-Key: unique-request-id


The server stores this key with the order. If another request arrives with the same key, the server returns the previous result instead of creating a new order.

I would also add a unique database constraint on the idempotency key to prevent duplicates when identical requests arrive at the same time.

### 4. Database Transaction

I would start a database transaction for all database operations that must succeed or fail together.

Inside the transaction, I would:

1. Read the product and its current price from the database.
2. Verify that enough inventory is available.
3. Reserve or reduce the requested quantity safely.
4. Create the order with a status such as `pending_payment`.
5. Create the order item record with the quantity and the price at the time of purchase.

The price must always be read from the database. The system should never trust a price sent by the client.

If any operation fails, the transaction should be rolled back. This prevents creating an order without updating inventory or reducing inventory without creating the order.

### 5. Inventory Update

The inventory update must be concurrency-safe so that two customers cannot purchase the same final item.

I would use an atomic database update that succeeds only when enough stock is available.

Conceptually:


Update inventory only if available quantity >= requested quantity


If no row is updated, it means the inventory is insufficient, and the API should return:


409 Conflict


For systems that use external payment providers, reserving the inventory temporarily is usually better than permanently reducing it immediately.

If the payment succeeds, the reservation is confirmed. If the payment fails or the reservation expires, the inventory is released.

### 6. Payment Processing

Payment is handled by an external service, so I would not keep the database transaction open while waiting for the payment provider.

The recommended flow is:

1. Create the order with the status `pending_payment`.
2. Reserve the inventory.
3. Commit the database transaction.
4. Create a payment request with the payment provider.
5. Wait for the result or receive a webhook.
6. If payment succeeds, update the order status to `paid` or `confirmed`.
7. If payment fails, update the order to `payment_failed` and release the inventory reservation.

I would also use an idempotency key with the payment provider to prevent charging the customer twice during retries.

The system should not rely only on the browser response to confirm payment. It should verify a securely signed webhook from the payment provider.

### 7. Error Handling

I would use centralized error handling and return clear HTTP status codes:

* `400 Bad Request`: Invalid request data.
* `401 Unauthorized`: Missing or invalid authentication.
* `404 Not Found`: Product not found.
* `409 Conflict`: Insufficient inventory or duplicate request.
* `402 Payment Required`, or another suitable response: Payment failed.
* `500 Internal Server Error`: Unexpected server error.
* `503 Service Unavailable`: Payment service temporarily unavailable.

Sensitive technical details should not be returned to the client. Full error details should be written to logs with a `requestId` or `orderId` for easier debugging and tracing.

### 8. Final Response

If the order is created and payment has started successfully, the API may return:


{
  "orderId": 1250,
  "status": "pending_payment",
  "productId": 10,
  "quantity": 2,
  "totalAmount": 200,
  "paymentUrl": "..."
}


If the payment is completed immediately, the response may be:


{
  "orderId": 1250,
  "status": "confirmed",
  "totalAmount": 200
}


This design ensures valid input, authenticated users, safe inventory updates, reliable payment handling, duplicate-request protection, and consistent error management.


*/