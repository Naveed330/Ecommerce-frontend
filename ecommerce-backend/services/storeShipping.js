const FREE_SHIPPING_THRESHOLD = 300;

function qualifiesForFreeDelivery(amount, lines) {
  return Number(amount) >= FREE_SHIPPING_THRESHOLD ||
    (lines.length > 0 && lines.every((line) => line.freeDelivery === true));
}

module.exports = { qualifiesForFreeDelivery };
