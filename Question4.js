async function getUser(){
    return {
        id:1,
        name:"Ahmed"
    };
}


async function getOrders(userId){

    return [
        {
            id:1,
            amount:100
        },
        {
            id:2,
            amount:200
        }
    ]

}

async function getUserSummary(){
    let user;

    try{
        user = await getUser();
    } catch (error) {
        console.error("Error fetching user:", error);
        throw error;
    }

    if (!user || user.id == null) {
        throw new Error("Invalid user data");
    }

    let orders;

    try{
        orders = await getOrders(user.id);
    } catch (error) {
        console.error("Error fetching orders:", error);
        throw error;
    }

    const validOrders = Array.isArray(orders) ? orders : [];

    const totalSpent = validOrders.reduce((total, order) => total + (Number(order.amount) || 0), 0);

    return {
        user: user.name,
        ordersCount: validOrders.length,
        totalSpent
    };
}

getUserSummary()
    .then((summary) => {
    console.log(summary);
    })
    .catch((error) => {
        console.error(error.message);
    });