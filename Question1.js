
const orders = [
    { id: 1, customer: "Ahmed", total: 120, status: "completed" },
    { id: 2, customer: "Sara", total: 80, status: "pending" },
    { id: 3, customer: "Ali", total: 200, status: "completed" },
    { id: 4, customer: "Noor", total: 50, status: "cancelled" },
    { id: 5, customer: "Omar", total: 150, status: "completed" }
];


function getCompletedOrders(orders) {
    const completedOrders = orders
        .filter(order => order.status === "completed")
        .sort((a, b) => b.total - a.total);

    const totalAmount = completedOrders.reduce((sum, order) => sum + order.total, 0);

    return {
        totalOrders: completedOrders.length,
        totalAmount: totalAmount,
        orders: completedOrders
    };
}

const result = getCompletedOrders(orders);
    console.log(result);