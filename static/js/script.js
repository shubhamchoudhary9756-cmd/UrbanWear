// ==================================================
// Zenith JavaScript v16.4 (OPTIMIZED)
// ==================================================

"use strict";

// ==================================================
// GLOBAL DATA
// ==================================================
let cart = [];
let wishlist = [];

const CART_STORAGE_KEY = "cart";
const WISHLIST_STORAGE_KEY = "zenith_wishlist";

// ==================================================
// HELPER FUNCTIONS
// ==================================================
function getImageUrl(image) {
    if (!image) return "";
    image = String(image);
    if (image.startsWith("http://") || image.startsWith("https://") || image.startsWith("/")) {
        return image;
    }
    return `/static/${image}`;
}

function escapeHTML(value) {
    if (value === null || value === undefined) return "";
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function showToast(message, type = "success") {
    const existingToast = document.getElementById("zenith-toast");
    if (existingToast) existingToast.remove();

    const toast = document.createElement("div");
    toast.id = "zenith-toast";
    toast.className = `zenith-toast ${type}`;
    toast.innerHTML = `
        <i class="fa-solid ${type === "success" ? "fa-check-circle" : "fa-info-circle"}"></i>
        <span>${escapeHTML(message)}</span>
    `;

    document.body.appendChild(toast);
    setTimeout(() => { toast.classList.add("show"); }, 10);
    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => { toast.remove(); }, 300);
    }, 2500);
}

// ==================================================
// CART SYSTEM
// ==================================================
function loadCart() {
    try {
        const savedCart = localStorage.getItem(CART_STORAGE_KEY);
        if (!savedCart) { cart = []; return; }
        const parsedCart = JSON.parse(savedCart);
        cart = Array.isArray(parsedCart) ? parsedCart : [];
    } catch (error) {
        cart = [];
        localStorage.removeItem(CART_STORAGE_KEY);
    }
    normalizeCart();
}

function normalizeCart() {
    cart = cart
        .filter(item => item && item.id !== undefined && item.id !== null)
        .map(item => {
            let quantity = Number(item.quantity);
            if (!Number.isInteger(quantity) || quantity < 1) quantity = 1;
            if (quantity > 10) quantity = 10;
            return {
                id: Number(item.id),
                name: item.name || "Product",
                price: Number(item.price) || 0,
                image: item.image || "",
                quantity: quantity,
                size: item.size || null,
                color: item.color || null,
                customization: item.customization || null,
                is_customized: item.is_customized || false
            };
        });
    saveCart();
}

function saveCart() {
    try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (error) {}
}

function findProduct(id, size = null, color = null, isCustomized = false) {
    return cart.find(item => {
        if (isCustomized) return false;
        if (item.is_customized) return false;
        return (
            Number(item.id) === Number(id) &&
            (item.size || null) === (size || null) &&
            (item.color || null) === (color || null)
        );
    });
}

function updateCartCount() {
    const counter = document.getElementById("cart-count");
    if (counter) {
        let total = 0;
        cart.forEach(item => { total += Number(item.quantity) || 0; });
        counter.textContent = total;
    }
    updateBottomNavBadges();
    updateMiniCartCount();
}

function getSelectedSize() {
    const activeSize = document.querySelector(
        ".size-options button.active, .size-btn-nb.active, .size-btn-custom-nb.active"
    );
    if (!activeSize) return null;
    return activeSize.textContent.trim() || activeSize.dataset.size || null;
}

function getSelectedColor() {
    const activeColor = document.querySelector(
        ".color-options .color.active, .color-options-nb .color-nb.active"
    );
    if (!activeColor) return null;
    if (activeColor.dataset.color) return activeColor.dataset.color;
    if (activeColor.classList.contains("black")) return "Black";
    if (activeColor.classList.contains("white")) return "White";
    if (activeColor.classList.contains("blue")) return "Blue";
    if (activeColor.classList.contains("red")) return "Red";
    return null;
}

function addToCart(button) {
    if (!button) return;

    const id = Number(button.dataset.id);
    const name = button.dataset.name || "Product";
    const price = Number(button.dataset.price) || 0;
    const image = button.dataset.image || "";

    if (!id) { showToast("Unable to add this product.", "error"); return; }

    const quantityInput = document.getElementById("quantity");
    let quantity = quantityInput ? Number(quantityInput.value) : 1;
    if (!Number.isInteger(quantity) || quantity < 1) quantity = 1;
    if (quantity > 10) quantity = 10;

    const size = getSelectedSize();
    const color = getSelectedColor();
    const existing = findProduct(id, size, color);

    if (existing) {
        existing.quantity = Number(existing.quantity) + quantity;
        if (existing.quantity > 10) existing.quantity = 10;
    } else {
        cart.push({
            id: id, name: name, price: price, image: image,
            quantity: quantity, size: size, color: color,
            customization: null, is_customized: false
        });
    }

    saveCart();
    updateCartCount();

    let message = `${name} added to cart!`;
    if (size) message += ` (Size: ${size})`;
    if (color) message += ` (Color: ${color})`;
    showToast(message);

    if (document.getElementById("minicartDrawer")) openMiniCart();
}

function registerCartButtons() {
    document.addEventListener("click", function(event) {
        const button = event.target.closest(".add-cart");
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        addToCart(button);
    }, true);
}

function displayCart() {
    const cartContainer = document.getElementById("cart-items");
    if (!cartContainer) return;
    
    const totalElement = document.getElementById("grand-total");
    cartContainer.innerHTML = "";

    if (cart.length === 0) {
        cartContainer.innerHTML = `
            <div class="empty-cart-nb">
                <div class="empty-cart-icon-nb"><i class="fa-solid fa-cart-shopping"></i></div>
                <h2>Your Cart is Empty</h2>
                <p>Add some products to continue shopping.</p>
                <a href="/#products" class="empty-cart-btn-nb">
                    <i class="fa-solid fa-bag-shopping"></i> Continue Shopping
                </a>
            </div>
        `;
        if (totalElement) totalElement.textContent = "0";
        updateCartSummaryNB(0, 0);
        updateCartCount();
        clearCouponIfCartEmpty();
        return;
    }

    let grandTotal = 0;
    let totalQty = 0;

    cart.forEach((item, index) => {
        const price = Number(item.price) || 0;
        const quantity = Number(item.quantity) || 1;
        const subtotal = price * quantity;
        grandTotal += subtotal;
        totalQty += quantity;

        let cartImage = item.image;
        if (item.is_customized && item.customization) {
            const color = item.color || "white";
            const colorImageMap = {
                "white": "images/tshirts/tshirt-front.png",
                "red": "images/tshirts/tshirt-red.png",
                "green": "images/tshirts/tshirt-green.png",
                "cream": "images/tshirts/tshirt-cream.png",
                "pista": "images/tshirts/tshirt-pista.png",
                "pink": "images/tshirts/tshirt-pink.png"
            };
            if (colorImageMap[color]) cartImage = colorImageMap[color];
        }

        const imageUrl = getImageUrl(cartImage);

        let variantHTML = "";
        if (item.size) variantHTML += `<span>Size: <strong>${escapeHTML(item.size)}</strong></span>`;
        if (item.color) variantHTML += `<span>Color: <strong>${escapeHTML(item.color)}</strong></span>`;

        let customizationHTML = "";
        if (item.is_customized && item.customization) {
            const cust = item.customization;
            const front = cust.front || {};
            const back = cust.back || {};

            const fontSummary = (side) => {
                if (!side.text) return "";
                const parts = [];
                if (side.text_font) parts.push(side.text_font.split(",")[0].replace(/['"]/g, "").trim());
                if (side.text_weight && side.text_weight !== "700") {
                    const weightMap = { "300": "Light", "500": "Regular", "700": "Bold" };
                    parts.push(weightMap[side.text_weight] || side.text_weight);
                }
                if (side.text_style === "italic") parts.push("Italic");
                if (side.text_spacing !== undefined && Number(side.text_spacing) !== 1) {
                    const spacingMap = { 0: "Tight", 1: "Normal", 3: "Wide" };
                    parts.push(spacingMap[Number(side.text_spacing)] || "Normal");
                }
                return parts.length ? `<span class="cart-custom-font-nb"><i class="fa-solid fa-font"></i> ${escapeHTML(parts.join(" · "))}</span>` : "";
            };

            customizationHTML = `
                <div class="cart-customization-nb">
                    <div class="cart-custom-badge-nb"><i class="fa-solid fa-palette"></i> Customized</div>
                    ${front.logo || front.text ? `<div class="cart-custom-side-nb"><span class="cart-custom-label-nb">Front:</span>${front.logo ? `<span class="cart-custom-tag-nb"><i class="fa-solid fa-mountain"></i> ${escapeHTML(front.logo.replace('mountain-', 'Mountain '))}</span>` : ""}${front.text ? `<span class="cart-custom-tag-nb"><i class="fa-solid fa-font"></i> ${escapeHTML(front.text)}</span>` : ""}${fontSummary(front)}</div>` : ""}
                    ${back.logo || back.text ? `<div class="cart-custom-side-nb"><span class="cart-custom-label-nb">Back:</span>${back.logo ? `<span class="cart-custom-tag-nb"><i class="fa-solid fa-mountain"></i> ${escapeHTML(back.logo.replace('mountain-', 'Mountain '))}</span>` : ""}${back.text ? `<span class="cart-custom-tag-nb"><i class="fa-solid fa-font"></i> ${escapeHTML(back.text)}</span>` : ""}${fontSummary(back)}</div>` : ""}
                </div>
            `;
        }

        const cartItem = document.createElement("div");
        cartItem.className = "cart-item";
        cartItem.dataset.index = index;

        cartItem.innerHTML = `
            <img class="cart-item-img" src="${escapeHTML(imageUrl)}" alt="${escapeHTML(item.name)}" loading="lazy">
            <div class="cart-info">
                <h3>${escapeHTML(item.name)}${item.is_customized ? `<span class="customized-badge-inline"><i class="fa-solid fa-palette"></i></span>` : ""}</h3>
                <p class="cart-price">₹${price.toLocaleString("en-IN")}</p>
                ${variantHTML ? `<div class="cart-variants">${variantHTML}</div>` : ""}
                ${customizationHTML}
                <div class="cart-item-controls-mobile">
                    <div class="cart-quantity">
                        <button type="button" class="quantity-decrease" data-index="${index}">−</button>
                        <span>${quantity}</span>
                        <button type="button" class="quantity-increase" data-index="${index}">+</button>
                    </div>
                    <div class="cart-subtotal">₹${subtotal.toLocaleString("en-IN")}</div>
                    <button type="button" class="remove-btn" data-index="${index}" aria-label="Remove item"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>
            <div class="cart-quantity cart-quantity-desktop">
                <button type="button" class="quantity-decrease" data-index="${index}">−</button>
                <span>${quantity}</span>
                <button type="button" class="quantity-increase" data-index="${index}">+</button>
            </div>
            <div class="cart-subtotal cart-subtotal-desktop">₹${subtotal.toLocaleString("en-IN")}</div>
            <button type="button" class="remove-btn remove-btn-desktop" data-index="${index}" aria-label="Remove item"><i class="fa-solid fa-trash"></i></button>
        `;
        cartContainer.appendChild(cartItem);
    });

    if (totalElement) totalElement.textContent = grandTotal.toLocaleString("en-IN");
    updateCartSummaryNB(grandTotal, totalQty);
    registerCartActions();
    revalidateCouponOnCartChange();
}

function updateCartSummaryNB(subtotal, qty) {
    const subtotalEl = document.getElementById("subtotal-nb");
    if (subtotalEl) subtotalEl.textContent = subtotal.toLocaleString("en-IN");
    const countEl = document.getElementById("cart-items-count-nb");
    if (countEl) countEl.textContent = `(${qty})`;
    if (typeof window.updateShippingBar === "function") window.updateShippingBar(subtotal);
}

function registerCartActions() {
    const cartContainer = document.getElementById("cart-items");
    if (!cartContainer) return;

    cartContainer.querySelectorAll(".remove-btn").forEach(button => {
        button.addEventListener("click", function(event) {
            event.preventDefault();
            removeItemByIndex(Number(this.dataset.index));
        });
    });
    cartContainer.querySelectorAll(".quantity-decrease").forEach(button => {
        button.addEventListener("click", function(event) {
            event.preventDefault();
            changeQuantityByIndex(Number(this.dataset.index), -1);
        });
    });
    cartContainer.querySelectorAll(".quantity-increase").forEach(button => {
        button.addEventListener("click", function(event) {
            event.preventDefault();
            changeQuantityByIndex(Number(this.dataset.index), 1);
        });
    });
}

function changeQuantityByIndex(index, change) {
    if (index < 0 || index >= cart.length) return;
    let newQuantity = Number(cart[index].quantity) + Number(change);
    if (newQuantity <= 0) { removeItemByIndex(index); return; }
    if (newQuantity > 10) newQuantity = 10;
    cart[index].quantity = newQuantity;
    saveCart();
    updateCartCount();
    displayCart();
    renderMiniCart();
}

function removeItemByIndex(index) {
    if (index < 0 || index >= cart.length) return;
    cart.splice(index, 1);
    saveCart();
    updateCartCount();
    displayCart();
    renderMiniCart();
}

// ==================================================
// MINI-CART
// ==================================================
function openMiniCart() {
    const drawer = document.getElementById("minicartDrawer");
    const overlay = document.getElementById("minicartOverlay");
    if (!drawer || !overlay) return;
    renderMiniCart();
    drawer.classList.add("open");
    overlay.classList.add("show");
    document.body.classList.add("minicart-open");
}

function closeMiniCart() {
    const drawer = document.getElementById("minicartDrawer");
    const overlay = document.getElementById("minicartOverlay");
    if (!drawer || !overlay) return;
    drawer.classList.remove("open");
    overlay.classList.remove("show");
    document.body.classList.remove("minicart-open");
}

function goToCheckout() {
    if (!cart || cart.length === 0) { showToast("Your cart is empty.", "error"); return; }
    window.location.href = "/checkout";
}

function updateMiniCartCount() {
    const countEl = document.getElementById("minicartCount");
    if (!countEl) return;
    let total = 0;
    cart.forEach(item => { total += Number(item.quantity) || 0; });
    countEl.textContent = `(${total})`;
}

function renderMiniCart() {
    const container = document.getElementById("minicartItems");
    if (!container) return;
    const footer = document.getElementById("minicartFooter");
    const subtotalEl = document.getElementById("minicartSubtotal");

    container.innerHTML = "";
    updateMiniCartCount();

    if (!cart || cart.length === 0) {
        container.innerHTML = `
            <div class="minicart-empty">
                <div class="minicart-empty-icon"><i class="fa-solid fa-bag-shopping"></i></div>
                <h4>Your cart is empty</h4>
                <p>Looks like you haven't added anything yet.</p>
                <a href="/#products" class="minicart-empty-btn" onclick="closeMiniCart()"><i class="fa-solid fa-arrow-right"></i> Start Shopping</a>
            </div>
        `;
        if (subtotalEl) subtotalEl.textContent = "0";
        if (footer) footer.style.display = "none";
        return;
    }
    if (footer) footer.style.display = "";

    let subtotal = 0;
    cart.forEach((item, index) => {
        const price = Number(item.price) || 0;
        const quantity = Number(item.quantity) || 1;
        const lineTotal = price * quantity;
        subtotal += lineTotal;

        let itemImage = item.image;
        if (item.is_customized && item.customization) {
            const color = item.color || "white";
            const colorImageMap = { "white": "images/tshirts/tshirt-front.png", "red": "images/tshirts/tshirt-red.png", "green": "images/tshirts/tshirt-green.png", "cream": "images/tshirts/tshirt-cream.png", "pista": "images/tshirts/tshirt-pista.png", "pink": "images/tshirts/tshirt-pink.png" };
            if (colorImageMap[color]) itemImage = colorImageMap[color];
        }
        const imgUrl = getImageUrl(itemImage);

        let variantLine = "";
        if (item.size) variantLine += `<span class="minicart-variant">Size: ${escapeHTML(item.size)}</span>`;
        if (item.color) variantLine += `<span class="minicart-variant">Color: ${escapeHTML(item.color)}</span>`;
        if (item.is_customized) variantLine += `<span class="minicart-variant custom"><i class="fa-solid fa-palette"></i> Custom</span>`;

        const row = document.createElement("div");
        row.className = "minicart-item";
        row.dataset.index = index;

        row.innerHTML = `
            <a href="/product/${Number(item.id)}" class="minicart-item-img-wrap" onclick="closeMiniCart()"><img src="${escapeHTML(imgUrl)}" alt="${escapeHTML(item.name)}" loading="lazy"></a>
            <div class="minicart-item-info">
                <h4 class="minicart-item-name">${escapeHTML(item.name)}</h4>
                ${variantLine ? `<div class="minicart-item-variants">${variantLine}</div>` : ""}
                <div class="minicart-item-price">₹${price.toLocaleString("en-IN")}</div>
                <div class="minicart-item-controls">
                    <div class="minicart-qty">
                        <button type="button" class="minicart-qty-btn" data-action="decrease" data-index="${index}" aria-label="Decrease quantity">−</button>
                        <span>${quantity}</span>
                        <button type="button" class="minicart-qty-btn" data-action="increase" data-index="${index}" aria-label="Increase quantity">+</button>
                    </div>
                    <button type="button" class="minicart-remove" data-action="remove" data-index="${index}" aria-label="Remove item"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>
            <div class="minicart-line-total">₹${lineTotal.toLocaleString("en-IN")}</div>
        `;
        container.appendChild(row);
    });
    if (subtotalEl) subtotalEl.textContent = subtotal.toLocaleString("en-IN");
}

function registerMiniCart() {
    const container = document.getElementById("minicartItems");
    if (!container) return;

    container.addEventListener("click", function(event) {
        const btn = event.target.closest("button[data-action]");
        if (!btn) return;
        event.preventDefault();
        const action = btn.dataset.action;
        const index = Number(btn.dataset.index);
        if (Number.isNaN(index) || index < 0 || index >= cart.length) return;

        if (action === "increase") {
            const newQty = Number(cart[index].quantity) + 1;
            if (newQty > 10) { showToast("Max 10 per item allowed.", "error"); return; }
            cart[index].quantity = newQty;
        } else if (action === "decrease") {
            const newQty = Number(cart[index].quantity) - 1;
            if (newQty <= 0) { cart.splice(index, 1); showToast("Item removed from cart"); }
            else { cart[index].quantity = newQty; }
        } else if (action === "remove") {
            cart.splice(index, 1);
            showToast("Item removed from cart");
        }
        saveCart(); updateCartCount(); renderMiniCart();
        if (document.getElementById("cart-items")) displayCart();
    });

    document.addEventListener("keydown", function(event) {
        if (event.key === "Escape") {
            const drawer = document.getElementById("minicartDrawer");
            if (drawer && drawer.classList.contains("open")) closeMiniCart();
        }
    });
}

// ==================================================
// COUPON HELPERS
// ==================================================
function clearCouponIfCartEmpty() {
    if (cart.length === 0) {
        try {
            localStorage.removeItem("zenith_coupon_code");
            localStorage.removeItem("zenith_coupon_discount");
        } catch (e) {}
    }
}

async function revalidateCouponOnCartChange() {
    const couponCode = localStorage.getItem("zenith_coupon_code");
    if (!couponCode) return;
    const subtotalEl = document.getElementById("subtotal-nb");
    if (!subtotalEl) return;
    const subtotal = parseFloat((subtotalEl.textContent || "0").replace(/,/g, "")) || 0;
    if (subtotal <= 0) { clearCouponIfCartEmpty(); return; }

    try {
        const response = await fetch("/api/coupon/validate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: couponCode, amount: subtotal })
        });
        const data = await response.json();
        if (data.valid) {
            localStorage.setItem("zenith_coupon_discount", data.discount);
        } else {
            localStorage.removeItem("zenith_coupon_code");
            localStorage.removeItem("zenith_coupon_discount");
            if (document.getElementById("cart-items")) showToast("Coupon removed: " + (data.message || "no longer valid"), "error");
        }
    } catch (err) {}
}

// ==================================================
// CUSTOMIZATION
// ==================================================
function addCustomizedToCart() {
    const customizePage = document.querySelector(".customize-page-nb");
    if (!customizePage) return;

    const urlParts = window.location.pathname.split("/");
    const productId = Number(urlParts[urlParts.length - 1]);
    if (!productId) { showToast("Product not found.", "error"); return; }
    const productData = window.customizeProductData || null;
    if (!productData) { showToast("Product data missing.", "error"); return; }

    const activeColor = document.querySelector(".color-swatch-nb.active");
    const selectedColor = activeColor ? activeColor.dataset.color : "white";
    const selectedColorImageFront = activeColor ? (activeColor.dataset.imageFront || "tshirt-front.png") : "tshirt-front.png";
    const selectedColorImageBack = activeColor ? (activeColor.dataset.imageBack || "tshirt-back.png") : "tshirt-back.png";
    const activeSize = document.querySelector(".size-btn-custom-nb.active");
    const selectedSize = activeSize ? activeSize.dataset.size : "M";

    const frontLogo = window.selectedFrontLogo || null;
    const frontText = window.selectedFrontText || "";
    const frontLogoSize = window.selectedFrontLogoSize || 60;
    const frontLogoPos = window.selectedFrontLogoPos || { top: 38, left: 50 };
    const frontTextSize = window.selectedFrontTextSize || 16;
    const frontTextColor = window.selectedFrontTextColor || "#1a1a1a";
    const frontTextPos = window.selectedFrontTextPos || { top: 55, left: 50 };
    const frontTextFont = window.selectedFrontTextFont || "'Inter', sans-serif";
    const frontTextWeight = window.selectedFrontTextWeight || "700";
    const frontTextStyle = window.selectedFrontTextStyle || "normal";
    const frontTextSpacing = window.selectedFrontTextSpacing !== undefined ? window.selectedFrontTextSpacing : 1;

    const backLogo = window.selectedBackLogo || null;
    const backText = window.selectedBackText || "";
    const backLogoSize = window.selectedBackLogoSize || 60;
    const backLogoPos = window.selectedBackLogoPos || { top: 38, left: 50 };
    const backTextSize = window.selectedBackTextSize || 16;
    const backTextColor = window.selectedBackTextColor || "#1a1a1a";
    const backTextPos = window.selectedBackTextPos || { top: 55, left: 50 };
    const backTextFont = window.selectedBackTextFont || "'Inter', sans-serif";
    const backTextWeight = window.selectedBackTextWeight || "700";
    const backTextStyle = window.selectedBackTextStyle || "normal";
    const backTextSpacing = window.selectedBackTextSpacing !== undefined ? window.selectedBackTextSpacing : 1;

    let customizationPrice = 0;
    if (frontLogo) customizationPrice += 50;
    if (frontText) customizationPrice += 50;
    if (backLogo) customizationPrice += 50;
    if (backText) customizationPrice += 50;
    const totalPrice = (Number(productData.price) || 0) + customizationPrice;

    const customization = {
        color_front_image: selectedColorImageFront,
        color_back_image: selectedColorImageBack,
        front: { logo: frontLogo, text: frontText, logo_size: frontLogoSize, logo_position: frontLogoPos, text_size: frontTextSize, text_color: frontTextColor, text_position: frontTextPos, text_font: frontTextFont, text_weight: frontTextWeight, text_style: frontTextStyle, text_spacing: frontTextSpacing },
        back: { logo: backLogo, text: backText, logo_size: backLogoSize, logo_position: backLogoPos, text_size: backTextSize, text_color: backTextColor, text_position: backTextPos, text_font: backTextFont, text_weight: backTextWeight, text_style: backTextStyle, text_spacing: backTextSpacing }
    };

    const existingIndex = cart.findIndex(item =>
        item.is_customized &&
        Number(item.id) === productId &&
        JSON.stringify(item.customization) === JSON.stringify(customization) &&
        item.size === selectedSize &&
        item.color === selectedColor
    );

    if (existingIndex !== -1) {
        cart[existingIndex].quantity = Number(cart[existingIndex].quantity) + 1;
        if (cart[existingIndex].quantity > 10) cart[existingIndex].quantity = 10;
        showToast("Customized item quantity updated!");
    } else {
        cart.push({
            id: productId,
            name: productData.name + " (Custom)",
            price: totalPrice,
            image: "images/tshirts/" + selectedColorImageFront,
            quantity: 1,
            size: selectedSize,
            color: selectedColor,
            customization: customization,
            is_customized: true
        });
        showToast("Customized product added to cart! 🎨");
    }

    saveCart();
    updateCartCount();
    setTimeout(() => { openMiniCart(); }, 300);
}

// ==================================================
// PRODUCT PAGE
// ==================================================
function changeImage(element) {
    const mainImage = document.getElementById("main-image");
    if (!mainImage || !element) return;
    const newSrc = element.dataset && element.dataset.img ? element.dataset.img : (element.querySelector && element.querySelector("img") ? element.querySelector("img").src : element.src);
    if (newSrc) mainImage.src = newSrc;
    document.querySelectorAll(".thumbnail, .thumb-nb").forEach(img => { img.classList.remove("active"); });
    element.classList.add("active");
}

function registerSizeButtons() {
    const buttons = document.querySelectorAll(".size-options button, .size-btn-nb");
    if (buttons.length === 0) return;
    buttons.forEach(button => {
        button.addEventListener("click", function(event) {
            event.preventDefault();
            buttons.forEach(btn => btn.classList.remove("active"));
            this.classList.add("active");
            const label = document.getElementById("selected-size-nb");
            if (label && this.dataset.size) label.textContent = this.dataset.size;
        });
    });
}

function registerColorButtons() {
    const colors = document.querySelectorAll(".color-options .color, .color-options-nb .color-nb");
    if (colors.length === 0) return;
    colors.forEach(color => {
        color.addEventListener("click", function(event) {
            event.preventDefault();
            colors.forEach(c => c.classList.remove("active"));
            this.classList.add("active");
            const label = document.getElementById("selected-color-nb");
            if (label && this.dataset.color) label.textContent = this.dataset.color;
        });
    });
}

// ==================================================
// WISHLIST
// ==================================================
function loadWishlist() {
    try {
        const savedWishlist = localStorage.getItem(WISHLIST_STORAGE_KEY);
        if (!savedWishlist) { wishlist = []; return; }
        const parsedWishlist = JSON.parse(savedWishlist);
        wishlist = Array.isArray(parsedWishlist) ? parsedWishlist : [];
    } catch (error) {
        wishlist = [];
        localStorage.removeItem(WISHLIST_STORAGE_KEY);
    }
    normalizeWishlist();
}

function normalizeWishlist() {
    const uniqueProducts = new Map();
    wishlist.forEach(item => {
        if (!item || item.id === undefined || item.id === null) return;
        const id = Number(item.id);
        if (!id) return;
        if (!uniqueProducts.has(id)) {
            uniqueProducts.set(id, {
                id: id, name: item.name || "Product", price: Number(item.price) || 0, old_price: Number(item.old_price) || 0,
                image: item.image || "", rating: item.rating || "", description: item.description || ""
            });
        }
    });
    wishlist = Array.from(uniqueProducts.values());
}

function saveWishlist() {
    try { localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist)); } catch (error) {}
}

function isInWishlist(id) { return wishlist.some(item => Number(item.id) === Number(id)); }

function updateWishlistCount() {
    const counters = document.querySelectorAll("#wishlist-count, #wishlist-count-nb");
    counters.forEach(counter => { counter.textContent = wishlist.length; });
    updateBottomNavBadges();
}

function getWishlistProductData(button) {
    if (!button) return null;
    let id = Number(button.dataset.id);
    let name = button.dataset.name || "";
    let price = Number(button.dataset.price) || 0;
    let oldPrice = Number(button.dataset.oldPrice || button.dataset.old_price) || 0;
    let image = button.dataset.image || "";
    let rating = button.dataset.rating || "";
    let description = button.dataset.description || "";

    const card = button.closest(".card, .product-card-nb, .related-card-nb");
    if (card) {
        const cartButton = card.querySelector(".add-cart");
        if (cartButton) {
            if (!id) id = Number(cartButton.dataset.id);
            if (!name) name = cartButton.dataset.name || "";
            if (!price) price = Number(cartButton.dataset.price) || 0;
            if (!image) image = cartButton.dataset.image || "";
        }
        if (!oldPrice) {
            const oldPriceElement = card.querySelector(".price span, .product-price-nb span");
            if (oldPriceElement) oldPrice = Number(oldPriceElement.textContent.replace(/[^\d]/g, "")) || 0;
        }
        if (!rating) {
            const ratingElement = card.querySelector(".rating, .product-rating-nb");
            if (ratingElement) rating = ratingElement.textContent.trim();
        }
    }
    if (!id) return null;
    return { id: id, name: name || "Product", price: price, old_price: oldPrice, image: image, rating: rating, description: description };
}

function toggleWishlist(button) {
    if (!button) return;
    const product = getWishlistProductData(button);
    if (!product) { showToast("Unable to add this product to wishlist.", "error"); return; }
    const existingIndex = wishlist.findIndex(item => Number(item.id) === Number(product.id));
    if (existingIndex !== -1) {
        wishlist.splice(existingIndex, 1);
        saveWishlist(); updateWishlistCount(); updateWishlistButtons();
        showToast(`${product.name} removed from wishlist`);
        return;
    }
    wishlist.push(product);
    saveWishlist(); updateWishlistCount(); updateWishlistButtons();
    showToast(`${product.name} added to wishlist ❤️`);
}

function updateWishlistButtons() {
    const buttons = document.querySelectorAll(".wishlist-btn, .wishlist-btn-nb, .wishlist-btn-icon");
    if (buttons.length === 0) return;
    buttons.forEach(button => {
        const product = getWishlistProductData(button);
        if (!product) return;
        const active = isInWishlist(product.id);
        const icon = button.querySelector("i");
        if (active) {
            button.classList.add("active");
            button.setAttribute("aria-label", "Remove from wishlist");
            button.setAttribute("title", "Remove from wishlist");
            if (icon) { icon.classList.remove("fa-regular"); icon.classList.add("fa-solid"); }
        } else {
            button.classList.remove("active");
            button.setAttribute("aria-label", "Add to wishlist");
            button.setAttribute("title", "Add to wishlist");
            if (icon) { icon.classList.remove("fa-solid"); icon.classList.add("fa-regular"); }
        }
    });
}

function registerWishlistButtons() {
    document.addEventListener("click", function(event) {
        const button = event.target.closest(".wishlist-btn, .wishlist-btn-nb, .wishlist-btn-icon");
        if (!button) return;
        event.preventDefault(); event.stopPropagation();
        toggleWishlist(button);
    });
    updateWishlistButtons();
}

function removeFromWishlist(id) {
    const numericId = Number(id);
    wishlist = wishlist.filter(item => Number(item.id) !== numericId);
    saveWishlist(); updateWishlistCount(); updateWishlistButtons();
    if (document.getElementById("wishlist-items")) displayWishlist();
    showToast("Removed from wishlist");
}

function clearWishlist() {
    if (wishlist.length === 0) return;
    if (!confirm("Are you sure you want to remove all wishlist items?")) return;
    wishlist = [];
    saveWishlist(); updateWishlistCount(); updateWishlistButtons(); displayWishlist();
    showToast("Wishlist cleared");
}

function addWishlistItemToCart(id) {
    const product = wishlist.find(item => Number(item.id) === Number(id));
    if (!product) return;
    const existing = findProduct(product.id, null, null);
    if (existing) {
        existing.quantity = Number(existing.quantity) + 1;
        if (existing.quantity > 10) existing.quantity = 10;
    } else {
        cart.push({ id: product.id, name: product.name, price: product.price, image: product.image, quantity: 1, size: null, color: null, customization: null, is_customized: false });
    }
    saveCart(); updateCartCount(); showToast(`${product.name} added to cart!`);
    if (document.getElementById("minicartDrawer")) openMiniCart();
}

// ==================================================
// WISHLIST PAGE
// ==================================================
function displayWishlist() {
    const container = document.getElementById("wishlist-items");
    if (!container) return;
    const emptyState = document.getElementById("wishlist-empty");
    const clearButton = document.getElementById("clear-wishlist");
    container.innerHTML = "";

    if (wishlist.length === 0) {
        if (emptyState) emptyState.style.display = "block";
        else {
            container.innerHTML = `
                <div class="empty-wishlist">
                    <div class="empty-wishlist-icon">❤️</div>
                    <h2>Your Wishlist is Empty</h2>
                    <p>Save your favorite products here and come back later.</p>
                    <a href="/#products" class="continue-shopping">Continue Shopping</a>
                </div>
            `;
        }
        if (clearButton) clearButton.style.display = "none";
        updateWishlistCount();
        return;
    }
    if (emptyState) emptyState.style.display = "none";
    if (clearButton) clearButton.style.display = "inline-flex";

    wishlist.forEach(product => {
        const item = document.createElement("div");
        item.className = "wishlist-card-nb";
        item.dataset.id = product.id;
        const imageUrl = getImageUrl(product.image);
        item.innerHTML = `
            <a href="/product/${Number(product.id)}" class="wishlist-img-wrap-nb"><img src="${escapeHTML(imageUrl)}" alt="${escapeHTML(product.name)}" loading="lazy"></a>
            <button type="button" class="wishlist-remove-nb" data-id="${Number(product.id)}" aria-label="Remove from wishlist"><i class="fa-solid fa-xmark"></i></button>
            <div class="wishlist-info-nb">
                <span class="wishlist-cat-nb">Wishlist</span>
                <h3 class="wishlist-name-nb"><a href="/product/${Number(product.id)}">${escapeHTML(product.name)}</a></h3>
                ${product.rating ? `<div class="wishlist-rating-nb"><i class="fa-solid fa-star"></i>${escapeHTML(product.rating)}</div>` : ""}
                <p class="wishlist-price-nb">₹${Number(product.price).toLocaleString("en-IN")}${product.old_price ? `<del>₹${Number(product.old_price).toLocaleString("en-IN")}</del>` : ""}</p>
                <div class="wishlist-actions-nb">
                    <button type="button" class="wishlist-add-cart-nb" data-id="${Number(product.id)}"><i class="fa-solid fa-cart-plus"></i> Add to Cart</button>
                    <button type="button" class="wishlist-remove-btn-nb" data-id="${Number(product.id)}" aria-label="Remove"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>
        `;
        container.appendChild(item);
    });
    registerWishlistPageActions();
}

function registerWishlistPageActions() {
    const container = document.getElementById("wishlist-items");
    if (!container) return;
    container.querySelectorAll(".wishlist-add-cart-nb").forEach(button => {
        button.addEventListener("click", function(event) { event.preventDefault(); event.stopPropagation(); addWishlistItemToCart(Number(this.dataset.id)); });
    });
    container.querySelectorAll(".wishlist-remove-btn-nb, .wishlist-remove-nb").forEach(button => {
        button.addEventListener("click", function(event) { event.preventDefault(); event.stopPropagation(); removeFromWishlist(Number(this.dataset.id)); });
    });
}

// ==================================================
// MOBILE DRAWER
// ==================================================
function openDrawer() {
    const drawer = document.getElementById("mobile-drawer");
    const overlay = document.getElementById("drawer-overlay");
    if (drawer) drawer.classList.add("open");
    if (overlay) overlay.classList.add("show");
    document.body.style.overflow = "hidden"; document.body.classList.add("drawer-open");
}

function closeDrawer() {
    const drawer = document.getElementById("mobile-drawer");
    const overlay = document.getElementById("drawer-overlay");
    if (drawer) drawer.classList.remove("open");
    if (overlay) overlay.classList.remove("show");
    document.body.style.overflow = ""; document.body.classList.remove("drawer-open");
}

function registerDrawer() {
    const hamburgerBtn = document.getElementById("hamburger-btn");
    const drawerClose = document.getElementById("drawer-close");
    const drawerOverlay = document.getElementById("drawer-overlay");
    if (hamburgerBtn) hamburgerBtn.addEventListener("click", function(e) { e.preventDefault(); openDrawer(); });
    if (drawerClose) drawerClose.addEventListener("click", closeDrawer);
    if (drawerOverlay) drawerOverlay.addEventListener("click", closeDrawer);
    document.querySelectorAll(".drawer-nav a").forEach(link => { link.addEventListener("click", function() { setTimeout(closeDrawer, 150); }); });
    document.addEventListener("keydown", function(e) { if (e.key === "Escape") closeDrawer(); });
}

// ==================================================
// BOTTOM NAV
// ==================================================
function registerBottomNav() {
    const currentPath = window.location.pathname;
    document.querySelectorAll(".bottom-nav-item").forEach(item => item.classList.remove("active"));
    if (currentPath === "/" || currentPath === "") { document.querySelector('.bottom-nav-item[data-page="home"]')?.classList.add("active"); }
    if (currentPath === "/cart") { document.querySelector('.bottom-nav-item[data-page="cart"]')?.classList.add("active"); }
    if (currentPath === "/wishlist") { document.querySelector('.bottom-nav-item[data-page="wishlist"]')?.classList.add("active"); }
    if (currentPath === "/profile" || currentPath === "/orders") { document.querySelector('.bottom-nav-item[data-page="profile"]')?.classList.add("active"); }
    if (currentPath === "/login" || currentPath === "/signup") { document.querySelector('.bottom-nav-item[data-page="login"]')?.classList.add("active"); }
}

function updateBottomNavBadges() {
    const cartCountEl = document.getElementById('cart-count');
    const wishlistCountEl = document.getElementById('wishlist-count');
    const cartCount = cartCountEl ? parseInt(cartCountEl.textContent) || 0 : 0;
    const wishlistCount = wishlistCountEl ? parseInt(wishlistCountEl.textContent) || 0 : 0;
    const bottomCartBadge = document.getElementById('bottom-cart-count');
    const bottomWishlistBadge = document.getElementById('bottom-wishlist-count');
    if (bottomCartBadge) { bottomCartBadge.textContent = cartCount; bottomCartBadge.classList.toggle('show', cartCount > 0); }
    if (bottomWishlistBadge) { bottomWishlistBadge.textContent = wishlistCount; bottomWishlistBadge.classList.toggle('show', wishlistCount > 0); }
}

// ==================================================
// SEARCH
// ==================================================
function registerSearch() {
    const searchBtn = document.getElementById('search-btn');
    const searchOverlay = document.getElementById('search-overlay');
    const searchClose = document.getElementById('search-close');
    const searchInput = document.getElementById('search-input');
    if (!searchOverlay) return;

    function openSearch() { searchOverlay.classList.add('show'); document.body.style.overflow = 'hidden'; setTimeout(function() { if (searchInput) searchInput.focus(); }, 300); }
    function closeSearch() { searchOverlay.classList.remove('show'); document.body.style.overflow = ''; if (searchInput) searchInput.value = ''; }

    if (searchBtn) searchBtn.addEventListener('click', openSearch);
    if (searchClose) searchClose.addEventListener('click', closeSearch);
    searchOverlay.addEventListener('click', function(e) { if (e.target === searchOverlay) closeSearch(); });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape' && searchOverlay.classList.contains('show')) closeSearch(); });
}

// ==================================================
// HEADER SCROLL
// ==================================================
function registerHeaderScroll() {
    const mainHeader = document.querySelector('.main-header');
    if (!mainHeader) return;
    window.addEventListener('scroll', function() {
        if (window.scrollY > 10) mainHeader.classList.add('is-scrolled');
        else mainHeader.classList.remove('is-scrolled');
    }, { passive: true });
}

// ==================================================
// HERO CAROUSEL
// ==================================================
function registerHeroCarousel() {
    const carousel = document.getElementById('heroCarousel');
    const slides = document.querySelectorAll('.hero-slide');
    if (!carousel || slides.length === 0) return;
    
    const prevBtn = document.getElementById('heroPrev');
    const nextBtn = document.getElementById('heroNext');
    const dotsContainer = document.getElementById('heroDots');
    let currentIndex = 0;
    let autoPlayTimer = null;
    const AUTO_PLAY_INTERVAL = 5000;

    function createDots() {
        if (!dotsContainer) return;
        dotsContainer.innerHTML = '';
        slides.forEach((slide, index) => {
            const dot = document.createElement('button');
            dot.className = 'hero-dot' + (index === 0 ? ' active' : '');
            dot.setAttribute('aria-label', `Go to slide ${index + 1}`);
            dot.setAttribute('data-index', index);
            dot.addEventListener('click', () => { goToSlide(index); resetAutoPlay(); });
            dotsContainer.appendChild(dot);
        });
    }
    function goToSlide(index) {
        if (index < 0) index = slides.length - 1;
        if (index >= slides.length) index = 0;
        slides.forEach(slide => slide.classList.remove('active'));
        if (dotsContainer) dotsContainer.querySelectorAll('.hero-dot').forEach(dot => dot.classList.remove('active'));
        slides[index].classList.add('active');
        if (dotsContainer) { const activeDot = dotsContainer.querySelector(`.hero-dot[data-index="${index}"]`); if (activeDot) activeDot.classList.add('active'); }
        currentIndex = index;
    }
    function nextSlide() { goToSlide(currentIndex + 1); }
    function prevSlide() { goToSlide(currentIndex - 1); }
    function startAutoPlay() { stopAutoPlay(); autoPlayTimer = setInterval(nextSlide, AUTO_PLAY_INTERVAL); }
    function stopAutoPlay() { if (autoPlayTimer) { clearInterval(autoPlayTimer); autoPlayTimer = null; } }
    function resetAutoPlay() { stopAutoPlay(); startAutoPlay(); }

    if (prevBtn) prevBtn.addEventListener('click', () => { prevSlide(); resetAutoPlay(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { nextSlide(); resetAutoPlay(); });

    let touchStartX = 0, touchStartY = 0, touchEndX = 0, touchEndY = 0, isSwiping = false;
    carousel.addEventListener('touchstart', function(e) { touchStartX = e.changedTouches[0].screenX; touchStartY = e.changedTouches[0].screenY; touchEndX = touchStartX; touchEndY = touchStartY; isSwiping = false; stopAutoPlay(); }, { passive: true });
    carousel.addEventListener('touchmove', function(e) { touchEndX = e.changedTouches[0].screenX; touchEndY = e.changedTouches[0].screenY; const diffX = Math.abs(touchEndX - touchStartX); const diffY = Math.abs(touchEndY - touchStartY); if (diffX > diffY && diffX > 10) { isSwiping = true; if (e.cancelable) e.preventDefault(); } }, { passive: false });
    carousel.addEventListener('touchend', function(e) { if (!isSwiping) { startAutoPlay(); return; } const swipeThreshold = 30; const diff = touchStartX - touchEndX; if (diff > swipeThreshold) nextSlide(); else if (diff < -swipeThreshold) prevSlide(); isSwiping = false; startAutoPlay(); }, { passive: true });
    document.addEventListener('keydown', function(e) { const rect = carousel.getBoundingClientRect(); if (rect.bottom < 0 || rect.top > window.innerHeight) return; if (e.key === 'ArrowLeft') { prevSlide(); resetAutoPlay(); } else if (e.key === 'ArrowRight') { nextSlide(); resetAutoPlay(); } });
    carousel.addEventListener('mouseenter', stopAutoPlay);
    carousel.addEventListener('mouseleave', startAutoPlay);
    document.addEventListener('visibilitychange', function() { if (document.hidden) stopAutoPlay(); else startAutoPlay(); });

    createDots();
    startAutoPlay();
}

// ==================================================
// OFFER TIMER
// ==================================================
function registerOfferTimer() {
    const hoursEl = document.getElementById('timer-hours');
    const minsEl = document.getElementById('timer-mins');
    const secsEl = document.getElementById('timer-secs');
    if (!hoursEl || !minsEl || !secsEl) return;

    let saleEndTime = localStorage.getItem('zenith_sale_end');
    if (!saleEndTime) {
        saleEndTime = new Date().getTime() + (6 * 60 * 60 * 1000);
        localStorage.setItem('zenith_sale_end', saleEndTime);
    } else { saleEndTime = Number(saleEndTime); }

    function updateTimer() {
        const now = new Date().getTime();
        const diff = saleEndTime - now;
        if (diff <= 0) { hoursEl.textContent = '00'; minsEl.textContent = '00'; secsEl.textContent = '00'; localStorage.removeItem('zenith_sale_end'); return; }
        hoursEl.textContent = String(Math.floor(diff / (1000 * 60 * 60))).padStart(2, '0');
        minsEl.textContent = String(Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0');
        secsEl.textContent = String(Math.floor((diff % (1000 * 60)) / 1000)).padStart(2, '0');
    }
    updateTimer();
    setInterval(updateTimer, 1000);
}

// ==================================================
// SHOP THE LOOK
// ==================================================
function addAllLookItems() {
    const lookSection = document.querySelector(".shop-look-nb");
    if (!lookSection) return;
    const buttons = lookSection.querySelectorAll(".shop-look-add-nb");
    if (buttons.length === 0) return;

    let addedCount = 0;
    buttons.forEach(button => {
        const id = Number(button.dataset.id);
        if (!id) return;
        const existing = findProduct(id, null, null);
        if (existing) {
            existing.quantity = Number(existing.quantity) + 1;
            if (existing.quantity > 10) existing.quantity = 10;
        } else {
            cart.push({ id: id, name: button.dataset.name || "Product", price: Number(button.dataset.price) || 0, image: button.dataset.image || "", quantity: 1, size: null, color: null, customization: null, is_customized: false });
        }
        addedCount++;
    });
    if (addedCount > 0) {
        saveCart(); updateCartCount();
        showToast(`${addedCount} items added to cart! 🛒`);
        if (document.getElementById("minicartDrawer")) openMiniCart();
    }
}

// ==================================================
// RECENTLY VIEWED
// ==================================================
function trackRecentlyViewed() {
    const scriptTag = document.getElementById('product-data-script');
    if (!scriptTag) return;
    let product = null;
    try { product = JSON.parse(scriptTag.textContent); } catch (e) { return; }
    if (product) {
        let recentlyViewed = JSON.parse(localStorage.getItem('zenith_recently_viewed')) || [];
        recentlyViewed = recentlyViewed.filter(item => Number(item.id) !== Number(product.id));
        recentlyViewed.unshift({ id: product.id, name: product.name, price: product.price, image: product.image, rating: product.rating });
        if (recentlyViewed.length > 6) recentlyViewed = recentlyViewed.slice(0, 6);
        localStorage.setItem('zenith_recently_viewed', JSON.stringify(recentlyViewed));
    }
}

function displayRecentlyViewed() {
    const container = document.getElementById("recently-viewed-container");
    if (!container) return;
    let recentlyViewed = JSON.parse(localStorage.getItem('zenith_recently_viewed')) || [];
    const scriptTag = document.getElementById('product-data-script');
    if (scriptTag) {
        try { const currentProduct = JSON.parse(scriptTag.textContent); recentlyViewed = recentlyViewed.filter(item => Number(item.id) !== Number(currentProduct.id)); } catch (e) {}
    }
    if (recentlyViewed.length === 0) {
        const section = container.closest('.recently-viewed-section');
        if (section) section.style.display = 'none';
        return;
    }
    container.innerHTML = "";
    recentlyViewed.forEach(product => {
        const imageUrl = getImageUrl(product.image);
        const card = document.createElement("div");
        card.className = "recent-card-nb";
        card.innerHTML = `
            <a href="/product/${product.id}" class="recent-img-wrap"><img src="${escapeHTML(imageUrl)}" alt="${escapeHTML(product.name)}" loading="lazy"></a>
            <div class="recent-info">
                <h4><a href="/product/${product.id}">${escapeHTML(product.name)}</a></h4>
                <div class="recent-price">₹${Number(product.price).toLocaleString("en-IN")}</div>
            </div>
        `;
        container.appendChild(card);
    });
}

// ==================================================
// INITIALIZATION (SMART)
// ==================================================
document.addEventListener("DOMContentLoaded", function() {
    loadCart();
    loadWishlist();

    registerCartButtons();
    registerWishlistButtons();
    registerDrawer();
    registerSearch();
    registerHeaderScroll();
    registerSizeButtons();
    registerColorButtons();
    registerBottomNav();
    registerMiniCart();

    if (document.getElementById('heroCarousel')) registerHeroCarousel();
    if (document.getElementById('timer-hours')) registerOfferTimer();

    updateCartCount();
    updateWishlistCount();
    updateBottomNavBadges();
    renderMiniCart();

    if (document.getElementById("cart-items")) displayCart();
    if (document.getElementById("wishlist-items")) displayWishlist();

    const clearBtn = document.getElementById("clear-wishlist");
    if (clearBtn) clearBtn.addEventListener("click", clearWishlist);

    if (document.getElementById("recently-viewed-container")) {
        trackRecentlyViewed();
        displayRecentlyViewed();
    }

    // Bar Widths
    setTimeout(function() {
        document.querySelectorAll('.bar-fill-nb[data-width]').forEach(function(el) {
            var w = parseFloat(el.getAttribute('data-width')) || 0;
            el.style.width = w + '%';
        });
    }, 100);
});

// ==================================================
// INJECTED CSS (Only when needed)
// ==================================================
(function() {
    // Coupon CSS (only on cart/checkout pages)
    if (document.getElementById("cart-items") || document.querySelector(".coupon-input-wrap-nb")) {
        if (!document.getElementById("coupon-injected-styles")) {
            const style = document.createElement("style");
            style.id = "coupon-injected-styles";
            style.textContent = `/* ... coupon CSS ... */`; // Placeholder
            document.head.appendChild(style);
        }
    }
    // Reviews CSS (only on product pages)
    if (document.querySelector(".reviews-section-nb")) {
        if (!document.getElementById("reviews-injected-styles")) {
            const style = document.createElement("style");
            style.id = "reviews-injected-styles";
            style.textContent = `/* ... reviews CSS ... */`; // Placeholder
            document.head.appendChild(style);
        }
    }
})();