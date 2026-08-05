
const users = [
    { id: 1, name: "Ahmed" },
    { id: 2, name: "Sara" },
    { id: 3, name: "Ali" }
  ];

function getUserById(users, userId) {
    return users.find(user => user.id === userId) || null;
}
const result = getUserById(users,3);
console.log(result);