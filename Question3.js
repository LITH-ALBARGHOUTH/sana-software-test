const ORDER_STATUS_MESSAGES = {
    completed: "Completed",
    pending: "Pending",
    cancelled: "Cancelled",
    refunded: "Refunded",
    shipped: "Shipped"
};

const CUSTOMER_TYPES = {
    VIP: "VIP",
    REGULAR: "Regular",
    ENTERPRISE: "Enterprise"
};

function determineCustomerType(order) {
    if (order.customerType) {
        return order.customerType;
    }

    return order.total > 100 ? CUSTOMER_TYPES.VIP : CUSTOMER_TYPES.REGULAR;
}

function getOrderStatusMessage(status) {
    return ORDER_STATUS_MESSAGES[status] || "Unknown Status";
}

function processOrder(order) {
    if (!order || typeof order !== 'object') {
        throw new Error("Invalid order object");
    }

    const customerType = determineCustomerType(order);
    const statusMessage = getOrderStatusMessage(order.status);

    console.log(customerType);
    console.log(statusMessage);

    return {
        customerType,
        status: order.status,
        statusMessage
    };
}

const order ={
    id: 6,
    total: 120,
    status: "completed",
};

const result = processOrder(order);
console.log(result);
