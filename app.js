// Shipi E-Commerce Main Controller
// Handles SPA routing, UI renders, events, and DB synchronization

(function() {
  // Global Application State
  const AppState = {
    currentSearch: '',
    selectedCategory: null,
    productSort: 'popular', // popular, cheap, expensive, newest
    activeDbTable: 'users',
    flashSaleEndTime: getTomorrowZeroTime(),
    activeOrderTab: 'all', // all, pending_payment, to_ship, to_receive, completed
    activeSellerTab: 'products' // products, orders
  };

  // Helper: Get time for tomorrow 00:00:00 to run flash sale timer
  function getTomorrowZeroTime() {
    const tom = new Date();
    tom.setDate(tom.getDate() + 1);
    tom.setHours(0, 0, 0, 0);
    return tom.getTime();
  }

  // --- TOAST NOTIFICATION SYSTEM ---
  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = '<i class="fa-solid fa-circle-check"></i>';
    if (type === 'error') icon = '<i class="fa-solid fa-circle-exclamation"></i>';
    if (type === 'info') icon = '<i class="fa-solid fa-circle-info"></i>';

    toast.innerHTML = `${icon} <span>${message}</span>`;
    container.appendChild(toast);

    // Trigger animation
    setTimeout(() => toast.classList.add('show'), 50);

    // Remove toast
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  // Exposed review modal triggers (needed in HTML click handlers)
  window.openReviewModal = function(productId, orderId) {
    document.getElementById('review-product-id').value = productId;
    document.getElementById('review-order-id').value = orderId;
    document.getElementById('review-comment').value = '';
    
    // Reset stars to 5
    const stars = document.querySelectorAll('#star-rating-select span');
    stars.forEach((s, idx) => {
      if (idx < 5) s.classList.add('active');
      else s.classList.remove('active');
    });
    document.getElementById('star-rating-label').textContent = 'Sangat Baik';
    
    document.getElementById('review-modal').classList.add('active');
  };

  window.closeReviewModal = function() {
    document.getElementById('review-modal').classList.remove('active');
  };

  // --- INITIALIZATION ---
  window.addEventListener('DOMContentLoaded', () => {
    // Initialize DB
    ShipiDB.init();

    // Setup Header Event Listeners
    setupHeader();

    // Setup Database Inspector
    setupDatabaseInspector();

    // Start Flash Sale Countdown Clock
    startFlashSaleClock();

    // Setup Hash Route Listening
    window.addEventListener('hashchange', handleRouting);
    
    // Initial run
    handleRouting();

    // Global Database Change Listener
    window.addEventListener('shipi_db_changed', () => {
      updateHeaderStats();
      syncDatabaseInspectorView();
      // Only refresh the view if we are on a page that reflects real-time data changes dynamically
      const hash = window.location.hash;
      if (hash === '#/cart' || hash === '#/checkout' || hash === '#/profile' || hash === '#/seller') {
        renderCurrentPage();
      }
    });

    // Review Stars selector
    const reviewStars = document.querySelectorAll('#star-rating-select span');
    reviewStars.forEach(star => {
      star.addEventListener('click', (e) => {
        const rating = parseInt(star.getAttribute('data-value'));
        reviewStars.forEach(s => {
          const val = parseInt(s.getAttribute('data-value'));
          if (val <= rating) s.classList.add('active');
          else s.classList.remove('active');
        });
        
        const labels = ['Sangat Buruk', 'Buruk', 'Cukup', 'Baik', 'Sangat Baik'];
        document.getElementById('star-rating-label').textContent = labels[rating - 1];
      });
    });

    // Submit review action
    document.getElementById('btn-submit-review').addEventListener('click', () => {
      const prodId = document.getElementById('review-product-id').value;
      const orderId = document.getElementById('review-order-id').value;
      const rating = document.querySelectorAll('#star-rating-select span.active').length;
      const comment = document.getElementById('review-comment').value.trim();

      if (comment.length < 5) {
        showToast('Ulasan terlalu pendek (min. 5 karakter)', 'error');
        return;
      }

      try {
        ShipiDB.addReview(prodId, rating, comment);
        // If orderId is provided, check if we can mark review done or if we just complete the flow.
        // For simplicity, receiving order already marks completed. 
        showToast('Ulasan berhasil dikirim! Terima kasih.', 'success');
        closeReviewModal();
        // Redirect to profile
        window.location.hash = '#/profile';
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  // --- ROUTING ENGINE ---
  function handleRouting() {
    const hash = window.location.hash;
    const breadcrumb = document.getElementById('breadcrumb-content');
    
    // Clear and parse query params in hash
    let path = hash || '#/';
    let queryString = '';
    if (path.includes('?')) {
      const parts = path.split('?');
      path = parts[0];
      queryString = parts[1];
    }
    
    const params = new URLSearchParams(queryString);
    
    // Update breadcrumbs and active page
    if (path === '#/' || path === '#') {
      breadcrumb.innerHTML = `<a href="#/"><i class="fa-solid fa-house"></i> Home</a> &gt; <span>Beranda</span>`;
      AppState.selectedCategory = params.get('category') ? parseInt(params.get('category')) : null;
      AppState.currentSearch = params.get('search') || '';
      renderHome();
    } else if (path.startsWith('#/product/')) {
      const id = path.split('#/product/')[1];
      breadcrumb.innerHTML = `<a href="#/"><i class="fa-solid fa-house"></i> Home</a> &gt; <a href="#/">Produk</a> &gt; <span>Detail Produk</span>`;
      renderProductDetail(id);
    } else if (path === '#/cart') {
      breadcrumb.innerHTML = `<a href="#/"><i class="fa-solid fa-house"></i> Home</a> &gt; <span>Keranjang Belanja</span>`;
      renderCart();
    } else if (path === '#/checkout') {
      breadcrumb.innerHTML = `<a href="#/"><i class="fa-solid fa-house"></i> Home</a> &gt; <a href="#/cart">Keranjang</a> &gt; <span>Checkout</span>`;
      renderCheckout();
    } else if (path === '#/profile') {
      breadcrumb.innerHTML = `<a href="#/"><i class="fa-solid fa-house"></i> Home</a> &gt; <span>Akun Saya</span>`;
      renderProfile();
    } else if (path === '#/seller') {
      breadcrumb.innerHTML = `<a href="#/"><i class="fa-solid fa-house"></i> Home</a> &gt; <span>Seller Center</span>`;
      renderSeller();
    } else {
      // 404 Route
      document.getElementById('app').innerHTML = `
        <div class="text-center" style="padding: 80px 20px;">
          <i class="fa-solid fa-circle-exclamation" style="font-size: 64px; color: var(--danger); margin-bottom: 20px;"></i>
          <h2>Halaman Tidak Ditemukan</h2>
          <p class="mt-4" style="color: var(--gray-600);">Maaf, alamat URL yang Anda tuju tidak valid.</p>
          <a href="#/" class="btn-primary mt-4" style="text-decoration:none;">Kembali ke Beranda</a>
        </div>
      `;
    }
  }

  // Force re-renders of the current active page
  function renderCurrentPage() {
    handleRouting();
  }

  // --- HEADER MODULE ---
  function setupHeader() {
    const userSelect = document.getElementById('user-select');
    
    // Populate user switcher dropdown
    const users = ShipiDB.getTable('users');
    userSelect.innerHTML = users.map(u => `
      <option value="${u.id}" ${u.id === ShipiDB.getCurrentUser().id ? 'selected' : ''}>
        ${u.username} (${u.role.toUpperCase()})
      </option>
    `).join('');

    // Listener for user change
    userSelect.addEventListener('change', (e) => {
      const selectedId = parseInt(e.target.value);
      ShipiDB.setCurrentUser(selectedId);
      
      const user = ShipiDB.getCurrentUser();
      document.getElementById('current-role-badge').textContent = user.role;
      showToast(`Beralih simulasi ke akun: ${user.username}`, 'info');
      
      // Update link to dashboard visibility
      const sellerLink = document.getElementById('seller-center-link');
      if (user.role === 'seller') {
        sellerLink.style.fontWeight = 'bold';
      } else {
        sellerLink.style.fontWeight = 'normal';
      }
      
      // Re-route to home if user changes role to avoid landing on unauthorized views
      window.location.hash = '#/';
      renderCurrentPage();
    });

    // Set initial values
    const initialUser = ShipiDB.getCurrentUser();
    document.getElementById('current-role-badge').textContent = initialUser.role;
    
    // Setup Search bar submit
    const searchInput = document.getElementById('search-input');
    const searchBtn = document.getElementById('search-button');

    const triggerSearch = () => {
      const val = searchInput.value.trim();
      window.location.hash = `#/?search=${encodeURIComponent(val)}`;
    };

    searchBtn.addEventListener('click', triggerSearch);
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') triggerSearch();
    });

    updateHeaderStats();
  }

  function updateHeaderStats() {
    const user = ShipiDB.getCurrentUser();
    
    // Update balance
    const balanceEl = document.getElementById('shipipay-balance');
    if (balanceEl) {
      balanceEl.innerHTML = `<i class="fa-solid fa-wallet"></i> ShipiPay: Rp ${user.balance.toLocaleString('id-ID')}`;
    }

    // Update cart count
    const cartCountEl = document.getElementById('cart-count');
    if (cartCountEl) {
      const cart = ShipiDB.getCart(user.id);
      const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0);
      cartCountEl.textContent = totalQty;
    }
  }

  // --- DATABASE INSPECTOR MODULE ---
  function setupDatabaseInspector() {
    const inspector = document.getElementById('db-inspector');
    const toggle = document.getElementById('db-inspector-toggle');
    const arrow = document.getElementById('inspector-arrow');

    // Click to Toggle Collapse
    toggle.addEventListener('click', () => {
      inspector.classList.toggle('collapsed');
      if (inspector.classList.contains('collapsed')) {
        arrow.className = 'fa-solid fa-chevron-up';
      } else {
        arrow.className = 'fa-solid fa-chevron-down';
      }
    });

    // Setup tab listeners
    const tabs = document.querySelectorAll('.db-inspector-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        AppState.activeDbTable = tab.getAttribute('data-table');
        syncDatabaseInspectorView();
      });
    });

    // Control: Top Up
    document.getElementById('db-btn-topup').addEventListener('click', () => {
      const user = ShipiDB.getCurrentUser();
      ShipiDB.update('users', user.id, { balance: user.balance + 500000 });
      showToast('Ditambahkan saldo simulasi Rp 500.000 ke akun aktif!', 'success');
    });

    // Control: Add Voucher
    document.getElementById('db-btn-add-voucher').addEventListener('click', () => {
      const vouchers = ShipiDB.getTable('vouchers');
      if (vouchers.some(v => v.code === 'SHIPIOKETOP')) {
        showToast('Voucher SHIPIOKETOP sudah terdaftar!', 'info');
        return;
      }
      ShipiDB.insert('vouchers', {
        code: 'SHIPIOKETOP',
        discount_type: 'percentage',
        discount_value: 25,
        min_spend: 150000,
        active: true
      });
      showToast('Voucher SHIPIOKETOP (Diskon 25%) berhasil ditambahkan!', 'success');
    });

    // Control: Reset DB
    document.getElementById('db-btn-reset').addEventListener('click', () => {
      if (confirm('Apakah Anda yakin ingin me-reset seluruh database simulasi ke pengaturan pabrik (seed awal)?')) {
        ShipiDB.reset();
        showToast('Database berhasil di-reset ke kondisi awal!', 'info');
        window.location.hash = '#/';
        renderCurrentPage();
      }
    });

    syncDatabaseInspectorView();
  }

  function syncDatabaseInspectorView() {
    const tableData = ShipiDB.getTable(AppState.activeDbTable);
    const jsonContent = document.getElementById('db-json-content');
    if (jsonContent) {
      jsonContent.textContent = JSON.stringify(tableData, null, 2);
    }
  }

  // --- FLASH SALE TIMER ---
  function startFlashSaleClock() {
    function updateClock() {
      const now = Date.now();
      const diff = AppState.flashSaleEndTime - now;

      if (diff <= 0) {
        AppState.flashSaleEndTime = getTomorrowZeroTime();
        return;
      }

      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      const hEl = document.getElementById('fs-h');
      const mEl = document.getElementById('fs-m');
      const sEl = document.getElementById('fs-s');

      if (hEl && mEl && sEl) {
        hEl.textContent = String(hours).padStart(2, '0');
        mEl.textContent = String(minutes).padStart(2, '0');
        sEl.textContent = String(seconds).padStart(2, '0');
      }
    }

    updateClock();
    setInterval(updateClock, 1000);
  }


  // --- PAGE RENDERING MODULES ---

  // 1. HOME PAGE
  function renderHome() {
    const app = document.getElementById('app');
    const categories = ShipiDB.getTable('categories');
    const products = ShipiDB.getTable('products');
    
    // Filter Products based on state
    let filteredProducts = [...products];

    // Filter Category
    if (AppState.selectedCategory) {
      filteredProducts = filteredProducts.filter(p => p.category_id === AppState.selectedCategory);
    }

    // Filter Search Query
    if (AppState.currentSearch) {
      const q = AppState.currentSearch.toLowerCase();
      filteredProducts = filteredProducts.filter(p => 
        p.name.toLowerCase().includes(q) || 
        p.description.toLowerCase().includes(q)
      );
    }

    // Sort Products
    if (AppState.productSort === 'cheap') {
      filteredProducts.sort((a, b) => a.price - b.price);
    } else if (AppState.productSort === 'expensive') {
      filteredProducts.sort((a, b) => b.price - a.price);
    } else if (AppState.productSort === 'popular') {
      filteredProducts.sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0));
    } else if (AppState.productSort === 'newest') {
      filteredProducts.sort((a, b) => b.id - a.id);
    }

    // Header Search Input sync
    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.value = AppState.currentSearch;

    app.innerHTML = `
      <!-- Hero Promos -->
      <section class="hero-section">
        <div class="banner-slider">
          <div class="banner-content">
            <h2>Super Shipi Mega Sale!</h2>
            <p>Dapatkan gratis ongkir tanpa minimum belanja & cashback hingga 80% hari ini saja.</p>
            <a href="#/?category=2" class="banner-btn">Beli Gadget Sekarang</a>
          </div>
        </div>
        <div class="banner-side">
          <div class="side-promo">
            <h4>Pusat Voucher</h4>
            <p>Gunakan Voucher "SHIPIHEMAT10" & dapatkan potongan harga 10%.</p>
          </div>
          <div class="side-promo secondary">
            <h4>Gratis Ongkir</h4>
            <p>Min. belanja Rp 50rb dapet Gratis Ongkir se-Indonesia!</p>
          </div>
        </div>
      </section>

      <!-- Category Grid -->
      <section class="section-card">
        <div class="section-header">
          <h3 class="section-title"><i class="fa-solid fa-grid-2 section-title-icon"></i> Kategori Pilihan</h3>
        </div>
        <div class="categories-grid">
          <div class="category-item ${!AppState.selectedCategory ? 'active' : ''}" onclick="window.location.hash = '#/'">
            <div class="category-icon">🎒</div>
            <div class="category-name">Semua Kategori</div>
          </div>
          ${categories.map(cat => `
            <div class="category-item ${AppState.selectedCategory === cat.id ? 'active' : ''}" 
                 onclick="window.location.hash = '#/?category=${cat.id}'">
              <div class="category-icon">${cat.icon}</div>
              <div class="category-name">${cat.name}</div>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- Products & Flash Sale Header -->
      <section class="section-card">
        <div class="section-header">
          <div class="section-title" style="color: var(--primary);">
            <i class="fa-solid fa-fire section-title-icon"></i> SHIPI FLASH SALE
            <div class="countdown-container" style="margin-left:16px;">
              <span class="countdown-box" id="fs-h">00</span> :
              <span class="countdown-box" id="fs-m">00</span> :
              <span class="countdown-box" id="fs-s">00</span>
            </div>
          </div>
          <span style="font-size: 13px; color: var(--gray-600); font-weight:700;">Hanya Hari Ini!</span>
        </div>
        
        <!-- Sorting bar -->
        <div style="background-color: var(--gray-100); padding: 12px 20px; border-radius: 4px; margin-bottom: 20px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div style="display:flex; gap:10px; align-items:center; font-size:14px;">
            <span style="color: var(--gray-600); font-weight:600;">Urutkan:</span>
            <button class="sort-btn ${AppState.productSort === 'popular' ? 'text-primary' : ''}" id="sort-popular" style="font-weight:700;">Terpopuler</button>
            <button class="sort-btn ${AppState.productSort === 'newest' ? 'text-primary' : ''}" id="sort-newest" style="font-weight:700;">Terbaru</button>
            <button class="sort-btn ${AppState.productSort === 'cheap' ? 'text-primary' : ''}" id="sort-cheap" style="font-weight:700;">Harga Terendah</button>
            <button class="sort-btn ${AppState.productSort === 'expensive' ? 'text-primary' : ''}" id="sort-expensive" style="font-weight:700;">Harga Tertinggi</button>
          </div>
          <div style="font-size:13px; color: var(--gray-600);">
            Ditemukan <strong>${filteredProducts.length}</strong> produk
          </div>
        </div>

        <!-- Dynamic Product Listing -->
        ${filteredProducts.length === 0 ? `
          <div class="text-center" style="padding: 60px 0;">
            <i class="fa-solid fa-magnifying-glass" style="font-size: 48px; color: var(--gray-400); margin-bottom: 16px;"></i>
            <h4>Produk Tidak Ditemukan</h4>
            <p style="color:var(--gray-500); margin-top:8px;">Coba gunakan kata kunci pencarian yang lain atau hilangkan filter kategori.</p>
          </div>
        ` : `
          <div class="products-grid">
            ${filteredProducts.map(prod => `
              <div class="product-card" onclick="window.location.hash = '#/product/${prod.id}'">
                <div class="product-image-wrapper">
                  <img src="${prod.image_url}" alt="${prod.name}">
                  ${prod.sales_count > 500 ? `<span class="product-badge">LARIS</span>` : ''}
                </div>
                <div class="product-info">
                  <h4 class="product-name">${prod.name}</h4>
                  <div class="product-price-row">
                    <span class="product-price">Rp ${prod.price.toLocaleString('id-ID')}</span>
                  </div>
                  <div class="product-meta">
                    <div class="product-rating">
                      <i class="fa-solid fa-star star-icon"></i>
                      <span>${prod.rating.toFixed(1)}</span>
                    </div>
                    <span>Terjual ${prod.sales_count || 0}</span>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </section>
    `;

    // Hook up Sort Button Events
    const hookSort = (id, val) => {
      document.getElementById(id).addEventListener('click', () => {
        AppState.productSort = val;
        renderHome();
      });
    };
    hookSort('sort-popular', 'popular');
    hookSort('sort-newest', 'newest');
    hookSort('sort-cheap', 'cheap');
    hookSort('sort-expensive', 'expensive');
  }

  // 2. PRODUCT DETAIL PAGE
  function renderProductDetail(productId) {
    const app = document.getElementById('app');
    const prod = ShipiDB.getById('products', productId);

    if (!prod) {
      app.innerHTML = `<div class="text-center" style="padding:80px 20px;"><h3>Produk tidak ditemukan!</h3></div>`;
      return;
    }

    const shop = ShipiDB.getById('shops', prod.shop_id) || { name: 'Shipi Store', rating: 4.7 };
    const reviews = ShipiDB.getTable('reviews').filter(r => r.product_id === prod.id);
    const category = ShipiDB.getTable('categories').find(c => c.id === prod.category_id) || { name: 'Kategori' };

    // Default variant selection state
    let selectedVariant = prod.variants && prod.variants.length > 0 ? prod.variants[0] : null;

    app.innerHTML = `
      <div class="product-detail-layout">
        <!-- Image block -->
        <div class="product-detail-image-card">
          <div class="product-detail-image-large">
            <img src="${prod.image_url}" id="detail-main-img" alt="${prod.name}">
          </div>
        </div>

        <!-- Info block -->
        <div class="product-detail-info-card">
          <h2 class="detail-name">${prod.name}</h2>
          
          <div class="detail-stats">
            <div class="detail-stat-item">
              <span style="font-weight: 700; color: var(--primary); margin-right:4px;">${prod.rating.toFixed(1)}</span>
              <span style="color:var(--warning);"><i class="fa-solid fa-star"></i></span>
            </div>
            <div class="detail-stat-item">
              <span style="font-weight: 700;">${reviews.length}</span> <span style="color: var(--gray-600);">Penilaian</span>
            </div>
            <div class="detail-stat-item">
              <span style="font-weight: 700;">${prod.sales_count || 0}</span> <span style="color: var(--gray-600);">Terjual</span>
            </div>
          </div>

          <div class="detail-price-box">
            <span class="detail-price">Rp ${prod.price.toLocaleString('id-ID')}</span>
          </div>

          <!-- Variants -->
          ${prod.variants && prod.variants.length > 0 ? `
            <div class="detail-option-row">
              <span class="detail-option-label">Variasi</span>
              <div class="variant-pills" id="detail-variant-pills">
                ${prod.variants.map((v, i) => `
                  <button class="variant-pill ${i === 0 ? 'active' : ''}" data-variant="${v}">${v}</button>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <!-- Quantity -->
          <div class="detail-option-row">
            <span class="detail-option-label">Kuantitas</span>
            <div style="display:flex; align-items:center;">
              <div class="qty-selector">
                <button class="qty-btn" id="btn-qty-minus">-</button>
                <input type="number" id="detail-qty-input" class="qty-input" value="1" min="1" max="${prod.stock}">
                <button class="qty-btn" id="btn-qty-plus">+</button>
              </div>
              <span class="stock-text">Tersisa ${prod.stock} buah</span>
            </div>
          </div>

          <!-- Action buttons -->
          <div class="detail-actions">
            <button class="btn-add-cart" id="btn-add-to-cart">
              <i class="fa-solid fa-cart-plus"></i> Masukkan Keranjang
            </button>
            <button class="btn-buy-now" id="btn-buy-now">Beli Sekarang</button>
          </div>
        </div>
      </div>

      <!-- Shop info -->
      <div class="shop-card">
        <div class="shop-profile">
          <img class="shop-avatar" src="${shop.logo}" alt="${shop.name}">
          <div>
            <h4 class="shop-name">${shop.name}</h4>
            <div class="shop-status"><i class="fa-solid fa-circle" style="font-size: 8px;"></i> Aktif Sekarang</div>
          </div>
        </div>
        <div style="display: flex; gap: 24px; font-size:13px; color: var(--gray-600);">
          <div>Penilaian: <strong style="color:var(--primary);">${shop.rating}</strong></div>
          <div>Bergabung: <strong>2 Tahun Lalu</strong></div>
        </div>
        <button class="shop-btn" onclick="window.location.hash = '#/'"><i class="fa-solid fa-store"></i> Kunjungi Toko</button>
      </div>

      <!-- Description -->
      <div class="product-description-card">
        <h3 class="desc-title">Spesifikasi & Deskripsi Produk</h3>
        <p class="desc-content">${prod.description}</p>
      </div>

      <!-- Reviews -->
      <div class="reviews-card">
        <h3 class="desc-title">Penilaian Produk</h3>
        <div class="reviews-summary">
          <div>
            <span class="review-avg-rating">${prod.rating.toFixed(1)}</span> <span style="font-size:16px; color:var(--gray-600);">dari 5</span>
            <div class="review-avg-stars">
              ${'★'.repeat(Math.round(prod.rating))}${'☆'.repeat(5 - Math.round(prod.rating))}
            </div>
          </div>
          <div style="font-size:13px; color: var(--gray-700);">
            Menampilkan <strong>${reviews.length}</strong> ulasan pembeli
          </div>
        </div>

        <div class="review-list">
          ${reviews.length === 0 ? `
            <p class="text-center" style="padding: 20px 0; color:var(--gray-500);">Belum ada ulasan untuk produk ini.</p>
          ` : reviews.map(rev => `
            <div class="review-item">
              <div class="review-user-row">
                <span class="review-username">${rev.username}</span>
                <span class="review-date">${new Date(rev.created_at).toLocaleDateString('id-ID', {day: 'numeric', month: 'short', year: 'numeric'})}</span>
              </div>
              <div class="review-stars">
                ${'★'.repeat(rev.rating)}${'☆'.repeat(5 - rev.rating)}
              </div>
              <p class="review-comment">${rev.comment}</p>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    // Hook up Variant Selector
    const pills = document.querySelectorAll('#detail-variant-pills .variant-pill');
    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        pills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        selectedVariant = pill.getAttribute('data-variant');
      });
    });

    // Hook up Quantity change
    const qtyInput = document.getElementById('detail-qty-input');
    document.getElementById('btn-qty-minus').addEventListener('click', () => {
      let val = parseInt(qtyInput.value);
      if (val > 1) qtyInput.value = val - 1;
    });
    document.getElementById('btn-qty-plus').addEventListener('click', () => {
      let val = parseInt(qtyInput.value);
      if (val < prod.stock) qtyInput.value = val + 1;
    });

    // Action: Add to Cart
    document.getElementById('btn-add-to-cart').addEventListener('click', () => {
      const user = ShipiDB.getCurrentUser();
      const qty = parseInt(qtyInput.value);
      
      if (prod.stock < qty) {
        showToast('Stok tidak mencukupi!', 'error');
        return;
      }

      ShipiDB.addToCart(user.id, prod.id, selectedVariant, qty);
      showToast('Produk ditambahkan ke keranjang belanja!', 'success');
    });

    // Action: Buy Now
    document.getElementById('btn-buy-now').addEventListener('click', () => {
      const user = ShipiDB.getCurrentUser();
      const qty = parseInt(qtyInput.value);

      if (prod.stock < qty) {
        showToast('Stok tidak mencukupi!', 'error');
        return;
      }

      // Add to cart, make sure it is selected, then navigate to checkout
      ShipiDB.addToCart(user.id, prod.id, selectedVariant, qty);
      
      // Get cart to select just this item for direct checkout
      const cart = ShipiDB.getTable('cart');
      cart.forEach(item => {
        if (item.user_id === user.id) {
          // Select only our new buy-now item
          item.selected = (item.product_id === prod.id && item.variant === selectedVariant);
        }
      });
      ShipiDB.saveTable('cart', cart);

      window.location.hash = '#/checkout';
    });
  }

  // 3. SHOPPING CART PAGE
  function renderCart() {
    const app = document.getElementById('app');
    const user = ShipiDB.getCurrentUser();
    const cartItems = ShipiDB.getCartWithProducts(user.id);
    
    // Calculate total prices of selected items
    const selectedItems = cartItems.filter(i => i.selected);
    const subtotal = selectedItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    const totalCount = selectedItems.reduce((sum, item) => sum + item.quantity, 0);

    app.innerHTML = `
      <h2>Keranjang Belanja</h2>
      
      ${cartItems.length === 0 ? `
        <div class="text-center" style="padding: 80px 20px; background: white; border-radius: 8px; border: 1px solid var(--gray-200); box-shadow: var(--shadow-sm); margin-top:20px;">
          <i class="fa-solid fa-cart-shopping" style="font-size: 64px; color: var(--gray-300); margin-bottom: 20px;"></i>
          <h3>Keranjang Belanja Anda Kosong</h3>
          <p class="mt-4" style="color:var(--gray-600);">Ayo cari produk impian Anda dan penuhi keranjang belanja Anda!</p>
          <a href="#/" class="btn-primary mt-4" style="text-decoration:none;">Mulai Belanja</a>
        </div>
      ` : `
        <div class="cart-layout mt-4">
          <!-- Items List -->
          <div class="cart-items-container">
            <!-- Select All Header -->
            <div style="background-color: var(--white); border-radius: var(--radius-md); padding: 12px 20px; border: 1px solid var(--gray-200); box-shadow: var(--shadow-sm); display: flex; align-items:center; gap: 16px;">
              <input type="checkbox" id="cart-select-all" class="cart-checkbox" 
                     ${cartItems.every(i => i.selected) ? 'checked' : ''}>
              <span style="font-weight: 700; font-size:14px;">Pilih Semua (${cartItems.length} Produk)</span>
            </div>

            <!-- Items -->
            ${cartItems.map(item => `
              <div class="cart-item" data-id="${item.product_id}" data-variant="${item.variant}">
                <input type="checkbox" class="cart-checkbox item-select" 
                       ${item.selected ? 'checked' : ''}>
                
                <img src="${item.product.image_url}" class="cart-item-image" alt="${item.product.name}">
                
                <div class="cart-item-details">
                  <h4 class="cart-item-name"><a href="#/product/${item.product_id}">${item.product.name}</a></h4>
                  <span class="cart-item-variant">Variasi: ${item.variant || '-'}</span>
                </div>
                
                <span class="cart-item-price">Rp ${item.product.price.toLocaleString('id-ID')}</span>
                
                <div class="qty-selector">
                  <button class="qty-btn btn-cart-minus">-</button>
                  <input type="number" class="qty-input cart-qty-input" value="${item.quantity}" min="1" max="${item.product.stock}">
                  <button class="qty-btn btn-cart-plus">+</button>
                </div>
                
                <div class="cart-item-action">
                  <button class="btn-cart-remove"><i class="fa-regular fa-trash-can"></i></button>
                </div>
              </div>
            `).join('')}
          </div>

          <!-- Checkout summary sidebar -->
          <div class="cart-summary-card">
            <h3 class="summary-title">Ringkasan Belanja</h3>
            <div class="summary-row">
              <span>Total Barang Terpilih</span>
              <strong id="summary-count">${totalCount} pcs</strong>
            </div>
            <div class="summary-row">
              <span>Subtotal</span>
              <strong id="summary-subtotal">Rp ${subtotal.toLocaleString('id-ID')}</strong>
            </div>
            <div class="summary-row" style="font-size:12px; color: var(--gray-600);">
              * Gratis ongkir untuk pembelanjaan di atas Rp 150.000
            </div>
            <div class="summary-row total">
              <span>Total Harga</span>
              <span id="summary-total">Rp ${subtotal.toLocaleString('id-ID')}</span>
            </div>
            
            <button class="btn-checkout" id="btn-cart-checkout" ${selectedItems.length === 0 ? 'disabled style="background:var(--gray-400); cursor:not-allowed;"' : ''}>
              Checkout Belanjaan
            </button>
          </div>
        </div>
      `}
    `;

    // Hook Up select-all checkbox
    const selectAll = document.getElementById('cart-select-all');
    if (selectAll) {
      selectAll.addEventListener('change', (e) => {
        ShipiDB.toggleAllCartSelection(user.id, e.target.checked);
      });
    }

    // Hook Up single item checkboxes and qty buttons
    const items = document.querySelectorAll('.cart-item');
    items.forEach(el => {
      const pId = parseInt(el.getAttribute('data-id'));
      const variant = el.getAttribute('data-variant');
      const checkbox = el.querySelector('.item-select');
      const input = el.querySelector('.cart-qty-input');

      checkbox.addEventListener('change', () => {
        ShipiDB.toggleCartSelection(user.id, pId, variant);
      });

      el.querySelector('.btn-cart-minus').addEventListener('click', () => {
        const val = parseInt(input.value);
        ShipiDB.updateCartQuantity(user.id, pId, variant, val - 1);
      });

      el.querySelector('.btn-cart-plus').addEventListener('click', () => {
        const val = parseInt(input.value);
        ShipiDB.updateCartQuantity(user.id, pId, variant, val + 1);
      });

      input.addEventListener('change', (e) => {
        const val = parseInt(e.target.value);
        ShipiDB.updateCartQuantity(user.id, pId, variant, isNaN(val) ? 1 : val);
      });

      el.querySelector('.btn-cart-remove').addEventListener('click', () => {
        if (confirm('Hapus produk ini dari keranjang?')) {
          ShipiDB.removeFromCart(user.id, pId, variant);
          showToast('Produk dihapus dari keranjang!', 'info');
        }
      });
    });

    // Checkout click
    const chkBtn = document.getElementById('btn-cart-checkout');
    if (chkBtn) {
      chkBtn.addEventListener('click', () => {
        window.location.hash = '#/checkout';
      });
    }
  }

  // 4. CHECKOUT PAGE
  function renderCheckout() {
    const app = document.getElementById('app');
    const user = ShipiDB.getCurrentUser();
    const cartItems = ShipiDB.getCartWithProducts(user.id);
    const selectedItems = cartItems.filter(i => i.selected);

    if (selectedItems.length === 0) {
      app.innerHTML = `
        <div class="text-center" style="padding: 60px 0;">
          <h3>Tidak ada item untuk dicheckout</h3>
          <a href="#/cart" class="btn-primary mt-4" style="text-decoration:none;">Kembali ke Keranjang</a>
        </div>
      `;
      return;
    }

    // Default checkout variables
    let voucherCode = '';
    let discount = 0;
    let paymentMethod = 'ShipiPay';

    const subtotal = selectedItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    const shippingFee = subtotal > 150000 ? 0 : 15000;
    let grandTotal = subtotal + shippingFee - discount;

    const renderTotals = () => {
      document.getElementById('checkout-subtotal').textContent = `Rp ${subtotal.toLocaleString('id-ID')}`;
      document.getElementById('checkout-shipping').textContent = `Rp ${shippingFee.toLocaleString('id-ID')}`;
      document.getElementById('checkout-discount').textContent = `- Rp ${discount.toLocaleString('id-ID')}`;
      
      grandTotal = Math.max(0, subtotal + shippingFee - discount);
      document.getElementById('checkout-grand-total').textContent = `Rp ${grandTotal.toLocaleString('id-ID')}`;
      
      const shipipayOpt = document.getElementById('pay-opt-shipipay');
      if (paymentMethod === 'ShipiPay') {
        shipipayOpt.classList.add('active');
        if (user.balance < grandTotal) {
          document.getElementById('shipipay-warning').style.display = 'block';
        } else {
          document.getElementById('shipipay-warning').style.display = 'none';
        }
      } else {
        shipipayOpt.classList.remove('active');
        document.getElementById('shipipay-warning').style.display = 'none';
      }
    };

    app.innerHTML = `
      <h2>Checkout Pesanan</h2>

      <div class="checkout-layout mt-4">
        <div>
          <!-- Shipping Address -->
          <div class="checkout-section">
            <h3 class="checkout-section-title"><i class="fa-solid fa-location-dot"></i> Alamat Pengiriman</h3>
            <div class="address-box">
              <h5>${user.username} | ${user.email}</h5>
              <p id="checkout-address-text">${user.address}</p>
              <button id="btn-edit-address" style="color:var(--primary); font-size:12px; font-weight:700; margin-top:8px;"><i class="fa-regular fa-edit"></i> Ubah Alamat Pengiriman</button>
            </div>
            
            <!-- Address Edit Form (hidden initially) -->
            <div id="address-edit-container" style="display:none; margin-top:12px;">
              <textarea id="address-edit-textarea" class="form-control" style="height:60px; font-size:13px; font-family:inherit;">${user.address}</textarea>
              <div style="display:flex; gap:8px; margin-top:8px;">
                <button id="btn-save-address" class="btn-primary" style="padding: 6px 12px; font-size:12px;">Simpan</button>
                <button id="btn-cancel-address" class="btn-cart-remove" style="border:1px solid var(--gray-400); padding:6px 12px; border-radius:4px; font-size:12px;">Batal</button>
              </div>
            </div>
          </div>

          <!-- Checkout Items -->
          <div class="checkout-section">
            <h3 class="checkout-section-title"><i class="fa-solid fa-basket-shopping"></i> Rincian Produk</h3>
            <div style="font-size: 13px; color:var(--gray-600); border-bottom:1px solid var(--gray-100); padding-bottom:8px; margin-bottom:8px; display:grid; grid-template-columns: 80px 1fr 120px;">
              <span>Produk</span>
              <span>Nama & Variasi</span>
              <span style="text-align:right;">Subtotal</span>
            </div>
            ${selectedItems.map(item => `
              <div class="checkout-item">
                <img src="${item.product.image_url}" class="checkout-item-image" alt="">
                <div class="checkout-item-details">
                  <h5>${item.product.name}</h5>
                  <span style="font-size:11px; color:var(--gray-500);">Variasi: ${item.variant}</span>
                  <span style="font-size:11px; color:var(--gray-500); display:block;">Jumlah: ${item.quantity} x Rp ${item.product.price.toLocaleString('id-ID')}</span>
                </div>
                <div class="checkout-item-price">
                  Rp ${(item.product.price * item.quantity).toLocaleString('id-ID')}
                </div>
              </div>
            `).join('')}
          </div>

          <!-- Payment Options -->
          <div class="checkout-section">
            <h3 class="checkout-section-title"><i class="fa-solid fa-credit-card"></i> Metode Pembayaran</h3>
            <div class="payment-options">
              <button class="payment-option-btn active" id="pay-opt-shipipay" data-method="ShipiPay">
                ShipiPay
                <span>Saldo: Rp ${user.balance.toLocaleString('id-ID')}</span>
              </button>
              <button class="payment-option-btn" id="pay-opt-cod" data-method="COD (Bayar di Tempat)">
                Bayar di Tempat (COD)
                <span>Tunai saat barang tiba</span>
              </button>
              <button class="payment-option-btn" id="pay-opt-transfer" data-method="Transfer Bank">
                Transfer Bank
                <span>Virtual Account</span>
              </button>
            </div>
            
            <div id="shipipay-warning" style="display:none; color:var(--danger); font-size:13px; margin-top:12px; font-weight:600;">
              <i class="fa-solid fa-triangle-exclamation"></i> Saldo ShipiPay Anda kurang. Silakan klik Top Up di bagian Database Inspector di bawah layar.
            </div>
          </div>
        </div>

        <!-- Sidebar Summary & Order Action -->
        <div class="cart-summary-card">
          <h3 class="summary-title">Rincian Pembayaran</h3>
          
          <div class="voucher-section">
            <span style="font-size:13px; font-weight:700; color:var(--gray-700);">Gunakan Voucher Shipi</span>
            <div class="voucher-input-container">
              <input type="text" id="checkout-voucher-input" class="voucher-input" placeholder="Masukkan Kode (e.g. SHIPIHEMAT10)" value="">
              <button class="btn-apply-voucher" id="btn-apply-voucher">Gunakan</button>
            </div>
            <div id="voucher-status-msg" style="font-size:11px; margin-top:4px;"></div>
          </div>

          <div class="summary-row">
            <span>Subtotal Produk</span>
            <strong id="checkout-subtotal">Rp 0</strong>
          </div>
          <div class="summary-row">
            <span>Subtotal Pengiriman</span>
            <strong id="checkout-shipping">Rp 0</strong>
          </div>
          <div class="summary-row">
            <span>Diskon Voucher</span>
            <strong id="checkout-discount" style="color:var(--success);">- Rp 0</strong>
          </div>
          <div class="summary-row total">
            <span>Total Pembayaran</span>
            <span id="checkout-grand-total" style="font-size: 20px;">Rp 0</span>
          </div>

          <button class="btn-checkout" id="btn-place-order" style="margin-top:20px;">
            Buat Pesanan
          </button>
        </div>
      </div>
    `;

    renderTotals();

    // Toggle Payment Methods
    const pOpts = document.querySelectorAll('.payment-option-btn');
    pOpts.forEach(opt => {
      opt.addEventListener('click', () => {
        pOpts.forEach(o => o.classList.remove('active'));
        opt.classList.add('active');
        paymentMethod = opt.getAttribute('data-method');
        renderTotals();
      });
    });

    // Voucher application logic
    document.getElementById('btn-apply-voucher').addEventListener('click', () => {
      const code = document.getElementById('checkout-voucher-input').value.trim().toUpperCase();
      const statusEl = document.getElementById('voucher-status-msg');
      
      if (!code) {
        discount = 0;
        voucherCode = '';
        statusEl.innerHTML = '';
        renderTotals();
        return;
      }

      try {
        const vouchers = ShipiDB.getTable('vouchers');
        const voucher = vouchers.find(v => v.code === code && v.active);

        if (!voucher) {
          throw new Error('Voucher tidak ditemukan atau tidak aktif.');
        }

        if (subtotal < voucher.min_spend) {
          throw new Error(`Minimal belanja Rp ${voucher.min_spend.toLocaleString('id-ID')} belum terpenuhi.`);
        }

        if (voucher.discount_type === 'percentage') {
          discount = Math.round((subtotal * voucher.discount_value) / 100);
        } else {
          discount = voucher.discount_value;
        }

        voucherCode = code;
        statusEl.innerHTML = `<span style="color:var(--success); font-weight:700;"><i class="fa-solid fa-circle-check"></i> Voucher Berlaku! Potongan Rp ${discount.toLocaleString('id-ID')}</span>`;
        showToast('Voucher berhasil digunakan!', 'success');
      } catch (err) {
        discount = 0;
        voucherCode = '';
        statusEl.innerHTML = `<span style="color:var(--danger); font-weight:700;"><i class="fa-solid fa-circle-xmark"></i> ${err.message}</span>`;
        showToast(err.message, 'error');
      }
      renderTotals();
    });

    // Edit Address logic
    const addressText = document.getElementById('checkout-address-text');
    const addressForm = document.getElementById('address-edit-container');
    const addressTextarea = document.getElementById('address-edit-textarea');
    
    document.getElementById('btn-edit-address').addEventListener('click', () => {
      addressForm.style.display = 'block';
    });

    document.getElementById('btn-cancel-address').addEventListener('click', () => {
      addressForm.style.display = 'none';
      addressTextarea.value = user.address;
    });

    document.getElementById('btn-save-address').addEventListener('click', () => {
      const newAddress = addressTextarea.value.trim();
      if (!newAddress) {
        showToast('Alamat tidak boleh kosong!', 'error');
        return;
      }
      ShipiDB.update('users', user.id, { address: newAddress });
      user.address = newAddress; // update reference
      addressText.textContent = newAddress;
      addressForm.style.display = 'none';
      showToast('Alamat pengiriman berhasil diubah!', 'success');
    });

    // Create Order button
    document.getElementById('btn-place-order').addEventListener('click', () => {
      try {
        const addressVal = addressText.textContent;
        const newOrder = ShipiDB.checkout(user.id, voucherCode, paymentMethod, addressVal);
        
        showToast('Pesanan berhasil dibuat!', 'success');
        
        // Show paid success message if ShipiPay
        if (paymentMethod === 'ShipiPay') {
          showToast('Pembayaran otomatis dengan ShipiPay berhasil!', 'success');
        }

        // Redirect to profile to track transactions
        window.location.hash = '#/profile';
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // 5. PROFILE & ORDER HISTORY PAGE
  function renderProfile() {
    const app = document.getElementById('app');
    const user = ShipiDB.getCurrentUser();
    
    // Renders orders
    const renderOrderCards = () => {
      const orders = ShipiDB.getTable('orders').filter(o => o.user_id === user.id);
      
      // Filter based on tab state
      let filteredOrders = [...orders];
      if (AppState.activeOrderTab !== 'all') {
        filteredOrders = filteredOrders.filter(o => o.status === AppState.activeOrderTab);
      }

      // Sort newest first
      filteredOrders.sort((a,b) => b.id - a.id);

      const cardsContainer = document.getElementById('profile-orders-list');
      if (!cardsContainer) return;

      if (filteredOrders.length === 0) {
        cardsContainer.innerHTML = `
          <div class="text-center" style="padding: 60px 0; background:white; border: 1px solid var(--gray-200); border-radius: var(--radius-md);">
            <i class="fa-solid fa-receipt" style="font-size:48px; color:var(--gray-300); margin-bottom:12px;"></i>
            <p style="color:var(--gray-600);">Belum ada riwayat pesanan.</p>
          </div>
        `;
        return;
      }

      cardsContainer.innerHTML = filteredOrders.map(order => {
        let actionBtnHTML = '';
        let statusLabel = '';

        if (order.status === 'pending_payment') {
          statusLabel = 'Belum Bayar';
          actionBtnHTML = `<button class="order-action-btn btn-pay-order" data-id="${order.id}"><i class="fa-solid fa-credit-card"></i> Bayar Sekarang</button>`;
        } else if (order.status === 'to_ship') {
          statusLabel = 'Sedang Dikemas (Perlu Dikirim)';
          actionBtnHTML = `<span style="font-size:12px; color:var(--gray-600); font-weight:600;"><i class="fa-solid fa-box" style="color:var(--warning);"></i> Menunggu Kurir Seller</span>`;
        } else if (order.status === 'to_receive') {
          statusLabel = 'Sedang Dikirim';
          actionBtnHTML = `<button class="order-action-btn btn-receive-order" style="background-color: var(--success);" data-id="${order.id}"><i class="fa-solid fa-circle-check"></i> Pesanan Diterima</button>`;
        } else if (order.status === 'completed') {
          statusLabel = 'Selesai';
          // Check if already reviewed (for simplicity, we let them review anyway)
          actionBtnHTML = `<button class="order-action-btn btn-review-order" style="background-color:var(--dark);" data-id="${order.id}" data-prod-id="${order.items[0].product_id}"><i class="fa-solid fa-star" style="color:var(--warning);"></i> Beri Penilaian</button>`;
        } else if (order.status === 'cancelled') {
          statusLabel = 'Dibatalkan';
        }

        return `
          <div class="order-card">
            <div class="order-card-header">
              <span>No. Pesanan: <strong>#${order.id}</strong></span>
              <span class="order-card-status">${statusLabel}</span>
            </div>
            <div class="order-card-body">
              ${order.items.map(item => `
                <div class="order-card-item">
                  <img src="${item.image_url}" alt="">
                  <div>
                    <h5 class="order-card-item-name">${item.name}</h5>
                    <span style="font-size:11px; color:var(--gray-500);">Variasi: ${item.variant}</span>
                    <span style="font-size:11px; color:var(--gray-500); display:block;">Jumlah: ${item.quantity} x Rp ${item.price.toLocaleString('id-ID')}</span>
                  </div>
                  <div class="order-card-item-price">
                    Rp ${(item.price * item.quantity).toLocaleString('id-ID')}
                  </div>
                </div>
              `).join('')}
            </div>
            <div class="order-card-footer">
              <div style="font-size:12px; color:var(--gray-600);">
                Metode Pembayaran: <strong>${order.payment_method}</strong>
              </div>
              <div style="display:flex; align-items:center; gap:20px;">
                <div class="order-card-total">
                  Total Pesanan: <span>Rp ${order.grand_total.toLocaleString('id-ID')}</span>
                </div>
                ${actionBtnHTML}
              </div>
            </div>
          </div>
        `;
      }).join('');

      // Add listeners to order action buttons
      cardsContainer.querySelectorAll('.btn-pay-order').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = parseInt(btn.getAttribute('data-id'));
          try {
            ShipiDB.payOrder(id);
            showToast('Pembayaran berhasil!', 'success');
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });

      cardsContainer.querySelectorAll('.btn-receive-order').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = parseInt(btn.getAttribute('data-id'));
          try {
            ShipiDB.receiveOrder(id);
            showToast('Konfirmasi penerimaan sukses!', 'success');
            
            // Auto open review modal for the first item
            const ord = ShipiDB.getById('orders', id);
            if (ord && ord.items.length > 0) {
              openReviewModal(ord.items[0].product_id, id);
            }
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });

      cardsContainer.querySelectorAll('.btn-review-order').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = parseInt(btn.getAttribute('data-id'));
          const pId = parseInt(btn.getAttribute('data-prod-id'));
          openReviewModal(pId, id);
        });
      });
    };

    app.innerHTML = `
      <div class="profile-layout">
        <!-- Sidebar profile info -->
        <div class="profile-sidebar">
          <div class="profile-avatar-box">
            <div class="profile-avatar">${user.username.slice(0, 2).toUpperCase()}</div>
            <h4 class="profile-username">${user.username}</h4>
            <span style="font-size:12px; color:var(--gray-500);">${user.email}</span>
          </div>
          
          <div class="profile-menu-item active">
            <i class="fa-solid fa-list-check"></i> Pesanan Saya
          </div>
          <div class="profile-menu-item" style="color:var(--gray-400); cursor:not-allowed;">
            <i class="fa-regular fa-user"></i> Detail Profil (Segera)
          </div>
          <div class="profile-menu-item" style="color:var(--gray-400); cursor:not-allowed;">
            <i class="fa-solid fa-ticket"></i> Voucher Saya (Segera)
          </div>
        </div>

        <!-- Orders content -->
        <div>
          <div class="order-tabs">
            <button class="order-tab ${AppState.activeOrderTab === 'all' ? 'active' : ''}" data-tab="all">Semua</button>
            <button class="order-tab ${AppState.activeOrderTab === 'pending_payment' ? 'active' : ''}" data-tab="pending_payment">Belum Bayar</button>
            <button class="order-tab ${AppState.activeOrderTab === 'to_ship' ? 'active' : ''}" data-tab="to_ship">Dikemas</button>
            <button class="order-tab ${AppState.activeOrderTab === 'to_receive' ? 'active' : ''}" data-tab="to_receive">Dikirim</button>
            <button class="order-tab ${AppState.activeOrderTab === 'completed' ? 'active' : ''}" data-tab="completed">Selesai</button>
          </div>

          <div class="orders-list" id="profile-orders-list">
            <!-- Rendered dynamically -->
          </div>
        </div>
      </div>
    `;

    renderOrderCards();

    // Hook tab buttons
    const tabs = document.querySelectorAll('.order-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        AppState.activeOrderTab = tab.getAttribute('data-tab');
        renderOrderCards();
      });
    });
  }

  // 6. SELLER CENTER / DASHBOARD PAGE
  function renderSeller() {
    const app = document.getElementById('app');
    const user = ShipiDB.getCurrentUser();

    // Authorization check
    if (user.role !== 'seller') {
      app.innerHTML = `
        <div class="text-center" style="padding: 80px 20px; background:white; border-radius:8px; border:1px solid var(--gray-200);">
          <i class="fa-solid fa-store-slash" style="font-size: 64px; color: var(--danger); margin-bottom: 20px;"></i>
          <h2>Akses Ditolak</h2>
          <p class="mt-4" style="color:var(--gray-600);">Akun Anda saat ini bertindak sebagai <strong>Buyer (Pembeli)</strong>. Dashboard ini khusus untuk <strong>Seller (Penjual)</strong>.</p>
          <p style="font-size: 13px; color:var(--gray-500); margin-top:8px;">* Silakan ubah opsi "Simulasikan User" di bagian kanan atas header menjadi <strong>seller_demo</strong> terlebih dahulu.</p>
          <a href="#/" class="btn-primary mt-4" style="text-decoration:none;">Kembali ke Beranda</a>
        </div>
      `;
      return;
    }

    // Calculations for seller stats
    const products = ShipiDB.getTable('products').filter(p => p.shop_id === 1);
    const orders = ShipiDB.getTable('orders'); // shop_id 1 only in this clone
    
    const totalRevenue = orders.filter(o => o.status === 'completed' || o.status === 'to_receive' || o.status === 'to_ship')
                               .reduce((sum, o) => sum + o.grand_total, 0);

    const renderSellerTabContent = () => {
      const container = document.getElementById('seller-tab-content');
      if (!container) return;

      if (AppState.activeSellerTab === 'products') {
        container.innerHTML = `
          <!-- Product manager -->
          <div style="background-color: var(--white); border-radius: var(--radius-md); padding: 24px; border:1px solid var(--gray-200); box-shadow: var(--shadow-sm); margin-bottom:24px;">
            <h3 class="desc-title" style="margin-bottom:20px;">Tambah Produk Baru</h3>
            
            <form id="add-product-form">
              <div class="form-group">
                <label class="form-label">Nama Produk</label>
                <input type="text" id="p-name" class="form-control" placeholder="Contoh: Kaos Polos Combed 30s" required>
              </div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:16px;">
                <div class="form-group">
                  <label class="form-label">Harga (Rp)</label>
                  <input type="number" id="p-price" class="form-control" placeholder="Contoh: 75000" min="1000" required>
                </div>
                <div class="form-group">
                  <label class="form-label">Stok Awal</label>
                  <input type="number" id="p-stock" class="form-control" placeholder="Contoh: 100" min="1" required>
                </div>
              </div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:16px;">
                <div class="form-group">
                  <label class="form-label">Kategori</label>
                  <select id="p-category" class="form-control" required>
                    ${ShipiDB.getTable('categories').map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Variasi (pisahkan dengan koma)</label>
                  <input type="text" id="p-variants" class="form-control" placeholder="Contoh: Merah, Biru, Hijau atau S, M, L">
                </div>
              </div>
              <div class="form-group">
                <label class="form-label">Deskripsi Produk</label>
                <textarea id="p-desc" class="form-control" style="height:100px; resize:none;" placeholder="Tuliskan spesifikasi lengkap, keunggulan, ukuran, dll." required></textarea>
              </div>
              <button type="submit" class="btn-primary"><i class="fa-solid fa-plus"></i> Publikasikan Produk</button>
            </form>
          </div>

          <!-- Product list table -->
          <div style="background-color: var(--white); border-radius: var(--radius-md); padding: 24px; border:1px solid var(--gray-200); box-shadow: var(--shadow-sm);">
            <h3 class="desc-title">Daftar Produk Toko Anda (${products.length})</h3>
            <div style="overflow-x:auto; margin-top:20px;">
              <table style="width:100%; border-collapse:collapse; font-size:13px; text-align:left;">
                <thead>
                  <tr style="border-bottom:2px solid var(--gray-200); color:var(--gray-600); font-weight:700;">
                    <th style="padding:10px;">Gambar</th>
                    <th style="padding:10px;">Nama Produk</th>
                    <th style="padding:10px;">Harga</th>
                    <th style="padding:10px;">Stok</th>
                    <th style="padding:10px;">Terjual</th>
                    <th style="padding:10px;">Rating</th>
                    <th style="padding:10px; text-align:right;">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${products.map(p => `
                    <tr style="border-bottom:1px solid var(--gray-100);">
                      <td style="padding:10px;"><img src="${p.image_url}" style="width:40px; height:40px; object-fit:cover; border-radius:4px;" alt=""></td>
                      <td style="padding:10px; font-weight:600;">${p.name}</td>
                      <td style="padding:10px;">Rp ${p.price.toLocaleString('id-ID')}</td>
                      <td style="padding:10px;">${p.stock}</td>
                      <td style="padding:10px;">${p.sales_count || 0}</td>
                      <td style="padding:10px;"><i class="fa-solid fa-star" style="color:var(--warning);"></i> ${p.rating.toFixed(1)}</td>
                      <td style="padding:10px; text-align:right;">
                        <button class="btn-seller-delete" style="color:var(--danger);" data-id="${p.id}"><i class="fa-regular fa-trash-can"></i> Hapus</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;

        // Handle Add product form submit
        document.getElementById('add-product-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const categorySelect = document.getElementById('p-category');
          const categoryName = categorySelect.options[categorySelect.selectedIndex].text;
          const variantsVal = document.getElementById('p-variants').value.trim();
          
          const newProductData = {
            name: document.getElementById('p-name').value.trim(),
            price: parseInt(document.getElementById('p-price').value),
            stock: parseInt(document.getElementById('p-stock').value),
            category_id: parseInt(categorySelect.value),
            categoryName: categoryName,
            variants: variantsVal ? variantsVal.split(',').map(v => v.trim()) : [],
            description: document.getElementById('p-desc').value.trim()
          };

          try {
            ShipiDB.addProduct(newProductData);
            showToast('Produk baru berhasil dipublikasikan!', 'success');
            renderSeller(); // Reload page
          } catch(err) {
            showToast(err.message, 'error');
          }
        });

        // Handle Delete Product button
        container.querySelectorAll('.btn-seller-delete').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = parseInt(btn.getAttribute('data-id'));
            if (confirm('Apakah Anda yakin ingin menghapus produk ini dari toko?')) {
              ShipiDB.delete('products', id);
              showToast('Produk berhasil dihapus!', 'info');
              renderSeller(); // Reload page
            }
          });
        });

      } else if (AppState.activeSellerTab === 'orders') {
        // Orders list
        // Sort newest first
        const sortedOrders = [...orders].sort((a,b) => b.id - a.id);

        container.innerHTML = `
          <div style="background-color: var(--white); border-radius: var(--radius-md); padding: 24px; border:1px solid var(--gray-200); box-shadow: var(--shadow-sm);">
            <h3 class="desc-title">Daftar Pesanan Toko</h3>
            
            ${sortedOrders.length === 0 ? `
              <p class="text-center" style="padding: 40px 0; color:var(--gray-500);">Belum ada pesanan masuk dari pembeli.</p>
            ` : `
              <div style="display:flex; flex-direction:column; gap:16px; margin-top:20px;">
                ${sortedOrders.map(order => {
                  let badgeClass = 'warning';
                  let statusText = order.status;
                  let actionHTML = '';

                  if (order.status === 'pending_payment') {
                    statusText = 'Menunggu Pembayaran';
                    badgeClass = 'warning';
                  } else if (order.status === 'to_ship') {
                    statusText = 'Perlu Dikirim';
                    badgeClass = 'info';
                    actionHTML = `<button class="order-action-btn btn-ship-order" style="background-color:var(--info);" data-id="${order.id}"><i class="fa-solid fa-truck"></i> Kirim Pesanan</button>`;
                  } else if (order.status === 'to_receive') {
                    statusText = 'Sedang Dikirim';
                    badgeClass = 'info';
                  } else if (order.status === 'completed') {
                    statusText = 'Selesai';
                    badgeClass = 'success';
                  } else if (order.status === 'cancelled') {
                    statusText = 'Dibatalkan';
                    badgeClass = 'danger';
                  }

                  return `
                    <div style="border: 1px solid var(--gray-200); border-radius: 8px; padding:16px; background-color:var(--gray-100);">
                      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--gray-200); padding-bottom:8px; margin-bottom:12px; font-size:12px;">
                        <span>Pesanan <strong>#${order.id}</strong> | Pembeli: <strong>buyer_demo</strong></span>
                        <span class="badge ${badgeClass}">${statusText}</span>
                      </div>
                      
                      <!-- Items -->
                      <div style="display:flex; flex-direction:column; gap:8px;">
                        ${order.items.map(item => `
                          <div style="display:grid; grid-template-columns: 50px 1fr 100px; gap:12px; font-size:13px; align-items:center;">
                            <img src="${item.image_url}" style="width:40px; height:40px; object-fit:cover; border-radius:4px;" alt="">
                            <div>
                              <div style="font-weight:600;">${item.name}</div>
                              <div style="font-size:11px; color:var(--gray-500);">Variasi: ${item.variant} | Qty: ${item.quantity}</div>
                            </div>
                            <div style="text-align:right; font-weight:700;">Rp ${(item.price * item.quantity).toLocaleString('id-ID')}</div>
                          </div>
                        `).join('')}
                      </div>

                      <div style="margin-top:12px; font-size:11px; color:var(--gray-600); border-top:1px solid var(--gray-200); padding-top:8px;">
                        Alamat Pengiriman: <strong>${order.address}</strong>
                      </div>

                      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:12px; font-size:13px; font-weight:700;">
                        <div>
                          Metode: <span style="color:var(--gray-600);">${order.payment_method}</span>
                        </div>
                        <div style="display:flex; align-items:center; gap:16px;">
                          <span>Total Pendapatan: <span style="color:var(--primary); font-size:15px; font-weight:800;">Rp ${order.grand_total.toLocaleString('id-ID')}</span></span>
                          ${actionHTML}
                        </div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        `;

        // Action: Ship order
        container.querySelectorAll('.btn-ship-order').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = parseInt(btn.getAttribute('data-id'));
            try {
              ShipiDB.shipOrder(id);
              showToast(`Pesanan #${id} berhasil dikirim! Kurir sedang mengambil barang.`, 'success');
              renderSeller(); // Reload view
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        });
      }
    };

    app.innerHTML = `
      <div class="seller-layout">
        <!-- Seller Sidebar -->
        <div class="seller-menu">
          <div style="display:flex; align-items:center; gap:10px; margin-bottom:20px; padding-bottom:12px; border-bottom:1px solid var(--gray-200);">
            <div style="width:40px; height:40px; border-radius:50%; background-color:var(--primary); color:white; display:flex; align-items:center; justify-content:center; font-weight:800;">
              SP
            </div>
            <div>
              <h4 style="font-size:14px; font-weight:700;">Shipi Official</h4>
              <span style="font-size:11px; color:var(--success); font-weight:600;"><i class="fa-solid fa-circle" style="font-size:8px;"></i> Toko Aktif</span>
            </div>
          </div>

          <div class="seller-menu-title">Navigasi Toko</div>
          <button class="seller-menu-item ${AppState.activeSellerTab === 'products' ? 'active' : ''}" data-tab="products" style="width:100%; border:none; text-align:left;">
            <i class="fa-solid fa-box"></i> Manajemen Produk
          </button>
          <button class="seller-menu-item ${AppState.activeSellerTab === 'orders' ? 'active' : ''}" data-tab="orders" style="width:100%; border:none; text-align:left;">
            <i class="fa-solid fa-receipt"></i> Pesanan Masuk
          </button>
          
          <div class="seller-menu-title" style="margin-top:20px;">Keuangan</div>
          <div style="font-size:12px; color:var(--gray-600); padding-left:10px;">
            Saldo Dompet:<br>
            <strong style="color:var(--primary); font-size:14px;">Rp ${user.balance.toLocaleString('id-ID')}</strong>
          </div>
        </div>

        <!-- Main Dashboard content -->
        <div>
          <!-- Quick stats grid -->
          <div class="seller-stats">
            <div class="seller-stat-card">
              <span class="seller-stat-val">Rp ${totalRevenue.toLocaleString('id-ID')}</span>
              <span class="seller-stat-lbl">Total Omzet Penjualan</span>
            </div>
            <div class="seller-stat-card">
              <span class="seller-stat-val">${products.length}</span>
              <span class="seller-stat-lbl">Jumlah Produk</span>
            </div>
            <div class="seller-stat-card">
              <span class="seller-stat-val">${orders.filter(o => o.status === 'to_ship').length}</span>
              <span class="seller-stat-lbl">Pesanan Perlu Diproses</span>
            </div>
          </div>

          <!-- Dynamic tab content -->
          <div id="seller-tab-content">
            <!-- Rendered by renderSellerTabContent() -->
          </div>
        </div>
      </div>
    `;

    renderSellerTabContent();

    // Hook tab menu clicks
    const tabs = document.querySelectorAll('.seller-menu-item');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        AppState.activeSellerTab = tab.getAttribute('data-tab');
        renderSellerTabContent();
      });
    });
  }

})();
