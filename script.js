//   <!-- AppConfig: single source of truth for currency, tax, and discount policies -->

const AppConfig = {
    currency: '€', // default currency symbol
    locale: 'en-IE', // locale for number formatting
    tax: {
        rate: 0.095, // 9.5% tax
        inclusive: false // whether prices in menu are tax-inclusive
    },
    discounts: {
        // multiple discount rules supported
        cartThreshold: { threshold: 40, rate: 0.1 }, // 10% off when subtotal >= 40
        promoCodes: {
            WELCOME10: { type: 'percent', value: 0.10, minSubtotal: 0 },
            SAVE5: { type: 'fixed', value: 5, minSubtotal: 20 }
        }
    },
    delivery: {
        baseFee: 3.5,
        freeOver: 60
    },
    currencyFormatter(amount) {
        return new Intl.NumberFormat(this.locale, { style: 'currency', currency: 'EUR' }).format(amount);
    }
};

/*****************************
 * Mock data
 *****************************/
const restaurants = [
    {
        id: 'r1', name: 'La Trattoria', cuisine: 'Italian', time: '25-35 min', minOrder: 15, deliveryFrom: 3.5,
        menu: [
            { id: 'r1-1', name: 'Margherita Pizza', price: 11.5, desc: 'Tomato, mozzarella, basil' },
            { id: 'r1-2', name: 'Carbonara', price: 12.75, desc: 'Pasta, eggs, pancetta' },
            { id: 'r1-3', name: 'Bruschetta', price: 6.0, desc: 'Toasted bread, tomatoes' }
        ]
    },
    {
        id: 'r2', name: 'Burger House', cuisine: 'American', time: '20-30 min', minOrder: 0, deliveryFrom: 2.5,
        menu: [
            { id: 'r2-1', name: 'Classic Burger', price: 9.5, desc: 'Beef, lettuce, tomato' },
            { id: 'r2-2', name: 'Fries', price: 3.5, desc: 'Crispy fries' },
            { id: 'r2-3', name: 'Milkshake', price: 4.5, desc: 'Vanilla shake' }
        ]
    },
    {
        id: 'r3', name: 'Green Bowl', cuisine: 'Healthy', time: '30-40 min', minOrder: 10, deliveryFrom: 4.5,
        menu: [
            { id: 'r3-1', name: 'Quinoa Bowl', price: 10.0, desc: 'Quinoa, avocado, vegetables' },
            { id: 'r3-2', name: 'Kale Salad', price: 8.5, desc: 'Kale, nuts, dressing' }
        ]
    }
];

/*****************************
 * App state
 *****************************/
let state = {
    activeRestaurantId: null,
    cart: loadCart(), // { itemId: { restaurantId, item, qty } }
    appliedPromo: null
};

function saveCart() {
    localStorage.setItem('fd_cart_v1', JSON.stringify(state.cart));
    updateCartCount();
}
function loadCart() {
    try { return JSON.parse(localStorage.getItem('fd_cart_v1')) || {}; } catch (e) { return {}; }
}

/*****************************
 * Render functions
 *****************************/
const restaurantsList = document.getElementById('restaurants-list');
const menuSections = document.getElementById('menu-sections');
const restaurantName = document.getElementById('restaurant-name');
const restaurantCuisine = document.getElementById('restaurant-cuisine');
const restaurantDelivery = document.getElementById('restaurant-delivery');
const restaurantMin = document.getElementById('restaurant-min');
const cartItemsEl = document.getElementById('cart-items');

function renderRestaurants(filter = '') {
    restaurantsList.innerHTML = '';
    const filtered = restaurants.filter(r => (r.name + ' ' + r.cuisine).toLowerCase().includes(filter.toLowerCase()));
    filtered.forEach(r => {
        const div = document.createElement('div');
        div.className = 'p-3 rounded-lg border cursor-pointer hover:bg-gray-50 flex items-center justify-between';
        div.innerHTML = `
          <div>
            <h4 class=\"font-semibold\">${r.name}</h4>
            <p class=\"text-sm text-gray-500\">${r.cuisine} • ${r.time}</p>
          </div>
          <div class=\"text-sm text-right\"> <p>${AppConfig.currency}${r.deliveryFrom.toFixed(2)}</p> <p class=\"text-xs text-gray-500\">min ${AppConfig.currency}${r.minOrder.toFixed(2)}</p></div>
        `;
        div.addEventListener('click', () => selectRestaurant(r.id));
        restaurantsList.appendChild(div);
    });
}

function selectRestaurant(id) {
    const r = restaurants.find(x => x.id === id); if (!r) return;
    state.activeRestaurantId = id; renderRestaurantHeader(r); renderMenuSections(r.menu);
}

function renderRestaurantHeader(r) {
    restaurantName.textContent = r.name;
    restaurantCuisine.textContent = `${r.cuisine} • ${r.time}`;
    restaurantDelivery.textContent = `${AppConfig.currency}${r.deliveryFrom.toFixed(2)}`;
    restaurantMin.textContent = `${AppConfig.currency}${r.minOrder.toFixed(2)}`;
}

function renderMenuSections(menu) {
    menuSections.innerHTML = '';
    if (!menu || menu.length === 0) { menuSections.innerHTML = '<p class="text-gray-500">No items</p>'; return; }
    const ul = document.createElement('div');
    menu.forEach(item => {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between p-3 border rounded-lg mb-2';
        row.innerHTML = `
          <div>
            <h4 class=\"font-semibold\">${item.name}</h4>
            <p class=\"text-sm text-gray-500\">${item.desc || ''}</p>
          </div>
          <div class=\"text-right\"> 
            <p class=\"font-semibold\">${AppConfig.currency}${item.price.toFixed(2)}</p>
            <div class=\"mt-2 flex items-center gap-2 justify-end\">
              <button class=\"add-btn px-3 py-1 bg-rose-500 text-white rounded-lg\" data-id=\"${item.id}\">Add</button>
            </div>
          </div>
        `;
        ul.appendChild(row);
    });
    menuSections.appendChild(ul);

    // delegate add buttons
    menuSections.querySelectorAll('.add-btn').forEach(b => b.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        addToCart(id);
    }));
}

/*****************************
 * Cart logic
 *****************************/
function addToCart(itemId, qty = 1) {
    // find item and restaurant
    const r = restaurants.find(r => r.menu.some(m => m.id === itemId));
    if (!r) return;
    const item = r.menu.find(m => m.id === itemId);
    if (state.cart[itemId]) { state.cart[itemId].qty += qty; }
    else state.cart[itemId] = { restaurantId: r.id, item: { ...item }, qty };
    saveCart(); renderCart(); updateSummary();
}

function removeFromCart(itemId) {
    delete state.cart[itemId]; saveCart(); renderCart(); updateSummary();
}
function setQty(itemId, qty) {
    if (qty <= 0) { removeFromCart(itemId); return; }
    if (state.cart[itemId]) { state.cart[itemId].qty = qty; saveCart(); renderCart(); updateSummary(); }
}

function renderCart() {
    cartItemsEl.innerHTML = '';
    const entries = Object.entries(state.cart);
    if (entries.length === 0) { cartItemsEl.innerHTML = '<p class="text-gray-500">Your cart is empty</p>'; return; }
    entries.forEach(([id, data]) => {
        const div = document.createElement('div');
        div.className = 'flex items-center justify-between';
        div.innerHTML = `
          <div>
            <h4 class=\"font-semibold\">${data.item.name}</h4>
            <p class=\"text-xs text-gray-500\">${AppConfig.currency}${data.item.price.toFixed(2)} x ${data.qty}</p>
          </div>
          <div class=\"flex items-center gap-2\">
            <input type=\"number\" min=1 value=\"${data.qty}\" class=\"w-16 border rounded px-2 py-1 text-sm\" data-id=\"${id}\" />
            <button class=\"text-red-500 text-sm remove-btn\" data-id=\"${id}\">Remove</button>
          </div>
        `;
        cartItemsEl.appendChild(div);
    });
    // attach events
    cartItemsEl.querySelectorAll('input[type=number]').forEach(inp => inp.addEventListener('change', (e) => {
        const id = e.currentTarget.dataset.id; setQty(id, parseInt(e.currentTarget.value || 1, 10));
    }));
    cartItemsEl.querySelectorAll('.remove-btn').forEach(b => b.addEventListener('click', (e) => removeFromCart(e.currentTarget.dataset.id)));
}

function updateCartCount() {
    const count = Object.values(state.cart).reduce((s, i) => s + i.qty, 0);
    document.getElementById('cart-count').textContent = count;
}

/*****************************
 * Pricing summary
 *****************************/

function calculateSubtotal() {
    return Object.values(state.cart).reduce((sum, c) => sum + c.item.price * c.qty, 0);
}

function calculateTax(subtotal) {
    return AppConfig.tax.inclusive ? 0 : subtotal * AppConfig.tax.rate;
}

function calculateDeliveryFee(subtotal) {
    // determine if multiple restaurants involved -> extra fee per restaurant (simple model uses base)
    const restaurantsInCart = new Set(Object.values(state.cart).map(c => c.restaurantId));
    const base = Array.from(restaurantsInCart).reduce((s, rid) => s + (restaurants.find(r => r.id === rid)?.deliveryFrom || AppConfig.delivery.baseFee), 0);
    const fee = subtotal >= AppConfig.delivery.freeOver ? 0 : base;
    return fee;
}

function calculateDiscount(subtotal) {
    let discount = 0;
    // cart threshold discount
    if (subtotal >= AppConfig.discounts.cartThreshold.threshold) {
        discount += subtotal * AppConfig.discounts.cartThreshold.rate;
    }
    // promo code
    if (state.appliedPromo && AppConfig.discounts.promoCodes[state.appliedPromo]) {
        const promo = AppConfig.discounts.promoCodes[state.appliedPromo];
        if (subtotal >= (promo.minSubtotal || 0)) {
            if (promo.type === 'percent') discount += subtotal * promo.value;
            else discount += promo.value;
        }
    }
    return discount;
}

function updateSummary() {
    const subtotal = calculateSubtotal();
    const tax = calculateTax(subtotal);
    const deliveryFee = calculateDeliveryFee(subtotal);
    const discount = calculateDiscount(subtotal);
    const total = Math.max(0, subtotal + tax + deliveryFee - discount);

    // update UI elements in both places
    document.getElementById('subtotal').textContent = AppConfig.currency + subtotal.toFixed(2);
    document.getElementById('tax').textContent = AppConfig.currency + tax.toFixed(2);
    document.getElementById('delivery-fee').textContent = AppConfig.currency + deliveryFee.toFixed(2);
    document.getElementById('discount').textContent = '-' + AppConfig.currency + discount.toFixed(2);
    document.getElementById('total').textContent = AppConfig.currency + total.toFixed(2);

    document.getElementById('sb').textContent = AppConfig.currency + subtotal.toFixed(2);
    document.getElementById('tx').textContent = AppConfig.currency + tax.toFixed(2);
    document.getElementById('df').textContent = AppConfig.currency + deliveryFee.toFixed(2);
    document.getElementById('dc').textContent = '-' + AppConfig.currency + discount.toFixed(2);
    document.getElementById('tt').textContent = AppConfig.currency + total.toFixed(2);

    // checkout total
    document.getElementById('checkout-total').textContent = AppConfig.currency + total.toFixed(2);

    updateCartCount();
}

/*****************************
 * Promo code handling
 *****************************/
document.getElementById('apply-promo').addEventListener('click', () => {
    const code = document.getElementById('promo-input').value.trim().toUpperCase();
    if (!code) return alert('Enter a promo code');
    if (!AppConfig.discounts.promoCodes[code]) return alert('Invalid promo code');
    state.appliedPromo = code; renderAppliedPromo(); updateSummary();
    alert('Promo applied: ' + code);
});

function renderAppliedPromo() {
    if (state.appliedPromo) {
        document.getElementById('promo-input').value = state.appliedPromo;
    }
}

/*****************************
 * Checkout flow
 *****************************/
document.getElementById('proceed-checkout').addEventListener('click', openCheckout);
document.getElementById('checkout-sidebar').addEventListener('click', openCheckout);
document.getElementById('open-cart').addEventListener('click', () => { document.getElementById('sidebar-cart').classList.toggle('hidden'); });
document.getElementById('mobile-cart').addEventListener('click', () => { document.getElementById('sidebar-cart').classList.toggle('hidden'); });

function openCheckout() {
    if (Object.keys(state.cart).length === 0) return alert('Cart is empty');
    document.getElementById('screen-checkout').classList.remove('hidden');
    document.getElementById('screen-checkout').scrollTop = 0;
}
document.getElementById('close-checkout').addEventListener('click', () => document.getElementById('screen-checkout').classList.add('hidden'));

document.getElementById('checkout-form').addEventListener('submit', (e) => {
    e.preventDefault();
    // naive place order
    const form = new FormData(e.currentTarget);
    const order = {
        id: 'ORD-' + Date.now(),
        name: form.get('name'),
        phone: form.get('phone'),
        address: form.get('address'),
        notes: form.get('notes'),
        payment: form.get('payment'),
        items: state.cart,
        totals: {
            subtotal: calculateSubtotal(),
            tax: calculateTax(calculateSubtotal()),
            delivery: calculateDeliveryFee(calculateSubtotal()),
            discount: calculateDiscount(calculateSubtotal()),
            total: parseFloat(document.getElementById('checkout-total').textContent.replace(/[^0-9.-]+/g, ''))
        },
        placedAt: new Date().toISOString()
    };
    // pretend to submit
    console.log('Order placed', order);
    // clear cart
    state.cart = {}; state.appliedPromo = null; saveCart(); renderCart(); updateSummary();
    document.getElementById('screen-checkout').classList.add('hidden');
    document.getElementById('order-confirm').classList.remove('hidden');
});
document.getElementById('close-confirm').addEventListener('click', () => document.getElementById('order-confirm').classList.add('hidden'));

/*****************************
 * Misc UI events
 *****************************/
document.getElementById('search').addEventListener('input', (e) => renderRestaurants(e.currentTarget.value));

// initial render
renderRestaurants(); renderCart(); updateSummary();

// small helpers
(function attachNav() {
    document.getElementById('nav-restaurants').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    document.getElementById('nav-orders').addEventListener('click', () => alert('Orders: feature placeholder'));
    document.getElementById('nav-account').addEventListener('click', () => alert('Account: feature placeholder'));
})();

// expose some functions for console debugging (optional)
window.AppConfig = AppConfig; window.addToCart = addToCart; window.state = state;

