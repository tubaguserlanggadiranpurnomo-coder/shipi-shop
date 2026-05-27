// Shipi Mock Database System using localStorage
// Exposes window.ShipiDB to the global scope

(function() {
  const DB_PREFIX = 'shipi_db_';
  
  // Dynamic SVG Generator to run offline and look stunning
  function generatePlaceholderSVG(title, categoryName, colorStart, colorEnd) {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="100%" height="100%">
        <defs>
          <linearGradient id="grad-${title.replace(/\s+/g, '')}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:${colorStart};stop-opacity:1" />
            <stop offset="100%" style="stop-color:${colorEnd};stop-opacity:1" />
          </linearGradient>
          <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="8" stdDeviation="6" flood-opacity="0.15"/>
          </filter>
        </defs>
        <rect width="100%" height="100%" fill="url(#grad-${title.replace(/\s+/g, '')})" />
        
        <!-- Subtle background pattern -->
        <circle cx="200" cy="200" r="150" fill="white" opacity="0.05" />
        <circle cx="200" cy="200" r="100" fill="white" opacity="0.05" />
        
        <!-- Decorative Badge -->
        <rect x="140" y="32" width="120" height="24" rx="12" fill="white" opacity="0.15" />
        <text x="200" y="48" fill="white" font-family="'Plus Jakarta Sans', 'Inter', sans-serif" font-size="10" font-weight="bold" text-anchor="middle" letter-spacing="1.5">${categoryName.toUpperCase()}</text>
        
        <!-- Main Product Icon Placeholder based on category -->
        <g filter="url(#shadow)">
          <circle cx="200" cy="180" r="55" fill="white" opacity="0.95" />
          ${getCategoryIconSVG(categoryName)}
        </g>
        
        <!-- Text Overlay -->
        <text x="200" y="280" fill="white" font-family="'Plus Jakarta Sans', 'Inter', sans-serif" font-size="18" font-weight="800" text-anchor="middle" filter="drop-shadow(0px 2px 4px rgba(0,0,0,0.2))">
          ${title.split(' ').slice(0, 2).join(' ')}
        </text>
        <text x="200" y="305" fill="white" opacity="0.8" font-family="'Plus Jakarta Sans', 'Inter', sans-serif" font-size="12" font-weight="500" text-anchor="middle">
          ${title.split(' ').slice(2).join(' ') || 'Original Quality'}
        </text>
        
        <!-- Tag -->
        <rect x="160" y="330" width="80" height="20" rx="4" fill="#ffffff" />
        <text x="200" y="344" fill="${colorEnd}" font-family="'Plus Jakarta Sans', 'Inter', sans-serif" font-size="9" font-weight="bold" text-anchor="middle">OFFICIAL STORE</text>
      </svg>
    `;
    return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
  }

  function getCategoryIconSVG(category) {
    // Returns inline SVG path elements inside a 40x40 viewport positioned at (180, 160)
    switch(category.toLowerCase()) {
      case 'fashion':
        return `<path d="M192 150v60M180 162h40M185 160l-10-20h50l-10 20M175 160h50v45a15 15 0 0 1-15 15h-20a15 15 0 0 1-15-15z" stroke="#FF5722" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(180, 160) scale(1)"/>`;
      case 'elektronik':
        return `<rect x="182" y="162" width="36" height="26" rx="3" fill="none" stroke="#FF5722" stroke-width="3"/>
                <path d="M195 188l-5 10h20l-5-10M190 198h20" stroke="#FF5722" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      case 'kecantikan':
        return `<path d="M195 160h10v8h-10zm-5 8h20v25a10 10 0 0 1-20 0zm5 33h10v4h-10z" fill="none" stroke="#FF5722" stroke-width="3" stroke-linejoin="round"/>
                <circle cx="200" cy="155" r="5" fill="#FF5722" />`;
      case 'makanan & minuman':
        return `<path d="M185 165l5-15h20l5 15M185 165h30v30a15 15 0 0 1-30 0z" fill="none" stroke="#FF5722" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M210 150l5 40" stroke="#FF5722" stroke-width="2" stroke-linecap="round"/>`;
      case 'perlengkapan rumah':
        return `<path d="M182 178l18-18 18 18M188 178v22h24v-22M196 200v-8h8v8" fill="none" stroke="#FF5722" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
      default:
        return `<path d="M185 165h30v30h-30zm0 10h30M195 165v30" fill="none" stroke="#FF5722" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
  }

  // Initial Seed Data
  const SEED_DATA = {
    users: [
      { id: 1, username: 'buyer_demo', password: 'password123', email: 'buyer@shipi.com', role: 'buyer', balance: 1500000, address: 'Jl. Merdeka No. 45, Jakarta Pusat, DKI Jakarta, 10110' },
      { id: 2, username: 'seller_demo', password: 'password123', email: 'seller@shipi.com', role: 'seller', balance: 500000, address: 'Komp. Industri Shipi Block B, Tangerang, Banten, 15111' }
    ],
    shops: [
      { id: 1, name: 'Shipi Official Store', owner_id: 2, logo: 'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?w=100&auto=format&fit=crop&q=60', description: 'Toko resmi Shipi yang menyediakan berbagai gadget dan fashion berkualitas.', rating: 4.8 }
    ],
    categories: [
      { id: 1, name: 'Fashion', icon: '👕' },
      { id: 2, name: 'Elektronik', icon: '🔌' },
      { id: 3, name: 'Kecantikan', icon: '💄' },
      { id: 4, name: 'Makanan & Minuman', icon: '🍔' },
      { id: 5, name: 'Perlengkapan Rumah', icon: '🏠' }
    ],
    vouchers: [
      { code: 'SHIPIHEMAT10', discount_type: 'percentage', discount_value: 10, min_spend: 100000, active: true },
      { code: 'SHIPIGRATISONGKIR', discount_type: 'fixed', discount_value: 20000, min_spend: 50000, active: true },
      { code: 'CASHBACKMEGA', discount_type: 'fixed', discount_value: 50000, min_spend: 250000, active: true }
    ],
    products: [
      {
        id: 1,
        shop_id: 1,
        name: 'Kaos Oversize Streetwear Premium',
        description: 'Bahan Cotton Combed 24s premium. Tebal, dingin, lembut, dan sangat nyaman dipakai sehari-hari. Model cuttingan oversize korea trend terbaru 2026.',
        price: 89000,
        stock: 120,
        category_id: 1,
        rating: 4.7,
        sales_count: 532,
        variants: ['M - Hitam', 'L - Hitam', 'XL - Hitam', 'M - Putih', 'L - Putih', 'XL - Putih'],
        image_url: generatePlaceholderSVG('Kaos Oversize Streetwear Premium', 'Fashion', '#4A00E0', '#8E2DE2')
      },
      {
        id: 2,
        shop_id: 1,
        name: 'Sepatu Sneakers Klasik Urban Vibe',
        description: 'Sneakers kasual pria & wanita dengan bahan kulit sintetis premium dan sol karet tebal anti slip. Cocok untuk kuliah, nongkrong, maupun olahraga ringan.',
        price: 299000,
        stock: 45,
        category_id: 1,
        rating: 4.8,
        sales_count: 142,
        variants: ['39 - Hitam', '40 - Hitam', '41 - Hitam', '42 - Putih', '43 - Putih'],
        image_url: generatePlaceholderSVG('Sepatu Sneakers Klasik Urban Vibe', 'Fashion', '#F3904F', '#3B4371')
      },
      {
        id: 3,
        shop_id: 1,
        name: 'Smartphone Shipi Phone Pro X1',
        description: 'Layar AMOLED 6.7 inci 120Hz, RAM 8GB, Storage 256GB, Chipset Snapdragon terbaru, Kamera utama 108MP, Baterai 5000mAh dengan Super Fast Charge 67W.',
        price: 4999000,
        stock: 15,
        category_id: 2,
        rating: 4.9,
        sales_count: 38,
        variants: ['8GB/256GB Space Gray', '8GB/256GB Aurora Blue'],
        image_url: generatePlaceholderSVG('Smartphone Shipi Phone Pro X1', 'Elektronik', '#0f2027', '#203a43')
      },
      {
        id: 4,
        shop_id: 1,
        name: 'TWS Wireless Earbuds Pro Stereo',
        description: 'Kualitas suara Hi-Fi Bass, koneksi Bluetooth 5.3 stabil, IPX4 sweatproof, daya tahan baterai hingga 24 jam dengan charging case. Mendukung Active Noise Cancelling.',
        price: 199000,
        stock: 85,
        category_id: 2,
        rating: 4.6,
        sales_count: 984,
        variants: ['Black Matte', 'White Ceramic'],
        image_url: generatePlaceholderSVG('TWS Wireless Earbuds Pro Stereo', 'Elektronik', '#11998e', '#38ef7d')
      },
      {
        id: 5,
        shop_id: 1,
        name: 'Keyboard Mechanical RGB Gaming Hotswap',
        description: 'Keyboard mechanical layout 75% dengan 82 tombol. Full RGB backlight, switch hotswappable (3-pin/5-pin), double shot keycaps, serta koneksi wired USB Type-C.',
        price: 349000,
        stock: 30,
        category_id: 2,
        rating: 4.8,
        sales_count: 76,
        variants: ['Blue Switch', 'Brown Switch', 'Red Switch'],
        image_url: generatePlaceholderSVG('Keyboard Mechanical RGB Gaming Hotswap', 'Elektronik', '#00c6ff', '#0072ff')
      },
      {
        id: 6,
        shop_id: 1,
        name: 'Serum Wajah Glowing Niacinamide 10%',
        description: 'Serum pencerah kulit wajah dengan kandungan Niacinamide 10% dan Zinc 1%. Ampuh menyamarkan noda hitam, meratakan warna kulit, dan melembapkan kulit kering.',
        price: 65000,
        stock: 200,
        category_id: 3,
        rating: 4.7,
        sales_count: 1205,
        variants: ['15ml Travel Size', '30ml Regular Size'],
        image_url: generatePlaceholderSVG('Serum Wajah Glowing Niacinamide 10%', 'Kecantikan', '#f12711', '#f5af19')
      },
      {
        id: 7,
        shop_id: 1,
        name: 'Sunscreen Gel SPF 50+ PA++++ Daily Shield',
        description: 'Tabir surya bertekstur gel cair yang sangat ringan, tanpa whitecast, cepat menyerap, dan tidak lengket. Diperkaya dengan Centella Asiatica untuk menenangkan kulit.',
        price: 80000,
        stock: 150,
        category_id: 3,
        rating: 4.8,
        sales_count: 670,
        variants: ['50ml Tube'],
        image_url: generatePlaceholderSVG('Sunscreen Gel SPF 50 Daily Shield', 'Kecantikan', '#eecda3', '#ef629f')
      },
      {
        id: 8,
        shop_id: 1,
        name: 'Keripik Kaca Pedas Daun Jeruk Crunchy',
        description: 'Keripik singkong super tipis dan renyah dengan bumbu pedas cabai asli melimpah serta aroma segar daun jeruk purut. Pedasnya nendang, gurihnya pas!',
        price: 15000,
        stock: 450,
        category_id: 4,
        rating: 4.5,
        sales_count: 2431,
        variants: ['100g Original Pedas', '250g Hemat Pedas'],
        image_url: generatePlaceholderSVG('Keripik Kaca Pedas Daun Jeruk Crunchy', 'Makanan & Minuman', '#FF416C', '#FF4B2B')
      },
      {
        id: 9,
        shop_id: 1,
        name: 'Botol Minum Tumbler Vacuum Insulated 1L',
        description: 'Tumbler stainless steel SUS 304 double-wall. Tahan dingin hingga 24 jam dan tahan panas hingga 12 jam. Desain estetik minimalis dengan tali strap.',
        price: 125000,
        stock: 90,
        category_id: 5,
        rating: 4.9,
        sales_count: 310,
        variants: ['Sage Green 1L', 'Sand Beige 1L', 'Midnight Black 1L'],
        image_url: generatePlaceholderSVG('Botol Minum Tumbler Vacuum 1L', 'Perlengkapan Rumah', '#00B4DB', '#0083B0')
      },
      {
        id: 10,
        shop_id: 1,
        name: 'Lampu Tidur Proyektor Bintang Starry Sky',
        description: 'Proyektor langit malam dengan 8 mode nebula warna-warni yang berputar lambat. Dilengkapi dengan speaker Bluetooth dan remote control untuk memudahkan pengaturan.',
        price: 159000,
        stock: 40,
        category_id: 5,
        rating: 4.6,
        sales_count: 189,
        variants: ['Dengan Remote Control'],
        image_url: generatePlaceholderSVG('Lampu Tidur Proyektor Bintang Starry Sky', 'Perlengkapan Rumah', '#833ab4', '#fd1d1d')
      }
    ],
    cart: [
      { user_id: 1, product_id: 1, variant: 'M - Hitam', quantity: 2, selected: true },
      { user_id: 1, product_id: 4, variant: 'White Ceramic', quantity: 1, selected: false }
    ],
    orders: [
      {
        id: 10001,
        user_id: 1,
        shop_id: 1,
        items: [
          { product_id: 1, name: 'Kaos Oversize Streetwear Premium', variant: 'XL - Hitam', quantity: 1, price: 89000, image_url: '' },
          { product_id: 6, name: 'Serum Wajah Glowing Niacinamide 10%', variant: '30ml Regular Size', quantity: 1, price: 65000, image_url: '' }
        ],
        total_price: 154000,
        shipping_fee: 15000,
        discount: 10000,
        grand_total: 159000,
        status: 'completed',
        payment_method: 'ShipiPay',
        address: 'Jl. Merdeka No. 45, Jakarta Pusat, DKI Jakarta, 10110',
        created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() // 3 days ago
      },
      {
        id: 10002,
        user_id: 1,
        shop_id: 1,
        items: [
          { product_id: 5, name: 'Keyboard Mechanical RGB Gaming Hotswap', variant: 'Red Switch', quantity: 1, price: 349000, image_url: '' }
        ],
        total_price: 349000,
        shipping_fee: 20000,
        discount: 0,
        grand_total: 369000,
        status: 'to_ship',
        payment_method: 'COD (Bayar di Tempat)',
        address: 'Jl. Merdeka No. 45, Jakarta Pusat, DKI Jakarta, 10110',
        created_at: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString() // 12 hours ago
      }
    ],
    reviews: [
      { id: 1, product_id: 1, user_id: 1, username: 'buyer_demo', rating: 5, comment: 'Bahan bajunya adem banget, gila! Cocok banget buat iklim tropis. Ukuran XL pas banget di badan saya yang 178cm/75kg. Penjual juga ramah.', created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() },
      { id: 2, product_id: 6, user_id: 1, username: 'buyer_demo', rating: 4, comment: 'Setelah pemakaian 3 hari kulit jadi agak cerahan sedikit, semoga cocok terus. Packing tebal menggunakan bubble wrap ganda. Pengiriman agak lambat.', created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() }
    ]
  };

  // Helper to populate empty images in seed data
  SEED_DATA.orders.forEach(order => {
    order.items.forEach(item => {
      const prod = SEED_DATA.products.find(p => p.id === item.product_id);
      if (prod) item.image_url = prod.image_url;
    });
  });

  // DB core service
  const ShipiDB = {
    // Current logged-in user state (client-side only)
    _currentUserIdKey: DB_PREFIX + 'current_user_id',

    init() {
      // Check if DB is already initialized in localStorage
      let initialized = localStorage.getItem(DB_PREFIX + 'initialized');
      if (!initialized) {
        this.reset();
      }
    },

    reset() {
      // Seed all tables into localStorage
      for (const [table, data] of Object.entries(SEED_DATA)) {
        localStorage.setItem(DB_PREFIX + table, JSON.stringify(data));
      }
      localStorage.setItem(this._currentUserIdKey, '1'); // Default is buyer_demo
      localStorage.setItem(DB_PREFIX + 'initialized', 'true');
      this.triggerChangeEvent();
    },

    triggerChangeEvent() {
      const event = new CustomEvent('shipi_db_changed');
      window.dispatchEvent(event);
    },

    getTable(table) {
      this.init();
      const raw = localStorage.getItem(DB_PREFIX + table);
      return raw ? JSON.parse(raw) : [];
    },

    saveTable(table, data) {
      localStorage.setItem(DB_PREFIX + table, JSON.stringify(data));
      this.triggerChangeEvent();
    },

    getCurrentUser() {
      const userId = parseInt(localStorage.getItem(this._currentUserIdKey) || '1');
      const users = this.getTable('users');
      return users.find(u => u.id === userId) || users[0];
    },

    setCurrentUser(userId) {
      localStorage.setItem(this._currentUserIdKey, userId.toString());
      this.triggerChangeEvent();
    },

    // CRUD Base Helpers
    getById(table, id) {
      const list = this.getTable(table);
      return list.find(item => item.id === parseInt(id));
    },

    insert(table, data) {
      const list = this.getTable(table);
      const newId = list.length > 0 ? Math.max(...list.map(i => i.id || 0)) + 1 : 1;
      const newRecord = { id: newId, ...data };
      list.push(newRecord);
      this.saveTable(table, list);
      return newRecord;
    },

    update(table, id, updates) {
      const list = this.getTable(table);
      const index = list.findIndex(item => item.id === parseInt(id));
      if (index !== -1) {
        list[index] = { ...list[index], ...updates };
        this.saveTable(table, list);
        return list[index];
      }
      return null;
    },

    delete(table, id) {
      const list = this.getTable(table);
      const filtered = list.filter(item => item.id !== parseInt(id));
      this.saveTable(table, filtered);
      return true;
    },

    // Business Logic Utilities
    getCart(userId) {
      const cartList = this.getTable('cart');
      return cartList.filter(item => item.user_id === parseInt(userId));
    },

    addToCart(userId, productId, variant, quantity) {
      const cartList = this.getTable('cart');
      const existing = cartList.find(item => 
        item.user_id === parseInt(userId) && 
        item.product_id === parseInt(productId) && 
        item.variant === variant
      );

      if (existing) {
        existing.quantity += parseInt(quantity);
      } else {
        cartList.push({
          user_id: parseInt(userId),
          product_id: parseInt(productId),
          variant: variant,
          quantity: parseInt(quantity),
          selected: true
        });
      }
      this.saveTable('cart', cartList);
    },

    updateCartQuantity(userId, productId, variant, quantity) {
      const cartList = this.getTable('cart');
      const existing = cartList.find(item => 
        item.user_id === parseInt(userId) && 
        item.product_id === parseInt(productId) && 
        item.variant === variant
      );

      if (existing) {
        existing.quantity = parseInt(quantity);
        if (existing.quantity <= 0) {
          return this.removeFromCart(userId, productId, variant);
        }
      }
      this.saveTable('cart', cartList);
    },

    toggleCartSelection(userId, productId, variant) {
      const cartList = this.getTable('cart');
      const existing = cartList.find(item => 
        item.user_id === parseInt(userId) && 
        item.product_id === parseInt(productId) && 
        item.variant === variant
      );

      if (existing) {
        existing.selected = !existing.selected;
      }
      this.saveTable('cart', cartList);
    },

    toggleAllCartSelection(userId, isSelected) {
      const cartList = this.getTable('cart');
      cartList.forEach(item => {
        if (item.user_id === parseInt(userId)) {
          item.selected = isSelected;
        }
      });
      this.saveTable('cart', cartList);
    },

    removeFromCart(userId, productId, variant) {
      let cartList = this.getTable('cart');
      cartList = cartList.filter(item => 
        !(item.user_id === parseInt(userId) && 
          item.product_id === parseInt(productId) && 
          item.variant === variant)
      );
      this.saveTable('cart', cartList);
    },

    getCartWithProducts(userId) {
      const cart = this.getCart(userId);
      const products = this.getTable('products');
      return cart.map(item => {
        const prod = products.find(p => p.id === item.product_id);
        return {
          ...item,
          product: prod ? prod : { name: 'Produk Tidak Ditemukan', price: 0, image_url: '', stock: 0 }
        };
      });
    },

    checkout(userId, voucherCode, paymentMethod, shippingAddress) {
      const user = this.getCurrentUser();
      const cartWithItems = this.getCartWithProducts(userId);
      const selectedItems = cartWithItems.filter(i => i.selected);

      if (selectedItems.length === 0) {
        throw new Error('Tidak ada produk terpilih untuk checkout.');
      }

      // Calculate totals
      let total_price = 0;
      const orderItems = [];

      // Validate stock
      for (const item of selectedItems) {
        if (item.product.stock < item.quantity) {
          throw new Error(`Stok produk "${item.product.name}" tidak mencukupi.`);
        }
        total_price += item.product.price * item.quantity;
        orderItems.push({
          product_id: item.product_id,
          name: item.product.name,
          variant: item.variant,
          quantity: item.quantity,
          price: item.product.price,
          image_url: item.product.image_url
        });
      }

      // Calculate voucher discount
      let discount = 0;
      if (voucherCode) {
        const vouchers = this.getTable('vouchers');
        const voucher = vouchers.find(v => v.code.toUpperCase() === voucherCode.toUpperCase() && v.active);
        if (voucher) {
          if (total_price >= voucher.min_spend) {
            if (voucher.discount_type === 'percentage') {
              discount = Math.round((total_price * voucher.discount_value) / 100);
            } else {
              discount = voucher.discount_value;
            }
          } else {
            throw new Error(`Minimal belanja untuk voucher ini adalah Rp ${voucher.min_spend.toLocaleString('id-ID')}`);
          }
        } else {
          throw new Error('Voucher tidak valid atau sudah kedaluwarsa.');
        }
      }

      const shipping_fee = total_price > 150000 ? 0 : 15000; // Free shipping over 150k
      const grand_total = Math.max(0, total_price + shipping_fee - discount);

      // Handle ShipiPay balance deduction
      if (paymentMethod === 'ShipiPay') {
        if (user.balance < grand_total) {
          throw new Error('Saldo ShipiPay tidak mencukupi.');
        }
        // Deduct user balance
        this.update('users', user.id, { balance: user.balance - grand_total });
      }

      // Decrement stock and increment sales_count
      const allProducts = this.getTable('products');
      selectedItems.forEach(item => {
        const prod = allProducts.find(p => p.id === item.product_id);
        if (prod) {
          prod.stock -= item.quantity;
          prod.sales_count = (prod.sales_count || 0) + item.quantity;
        }
      });
      this.saveTable('products', allProducts);

      // Create order
      const newOrder = {
        user_id: user.id,
        shop_id: 1, // Default shop in this clone
        items: orderItems,
        total_price,
        shipping_fee,
        discount,
        grand_total,
        status: paymentMethod === 'ShipiPay' ? 'to_ship' : 'pending_payment',
        payment_method: paymentMethod,
        address: shippingAddress || user.address,
        created_at: new Date().toISOString()
      };

      const savedOrder = this.insert('orders', newOrder);

      // Remove checkout items from cart
      let cartList = this.getTable('cart');
      cartList = cartList.filter(item => 
        !(item.user_id === user.id && selectedItems.some(si => si.product_id === item.product_id && si.variant === item.variant))
      );
      this.saveTable('cart', cartList);

      return savedOrder;
    },

    payOrder(orderId) {
      const order = this.getById('orders', orderId);
      if (!order) throw new Error('Order tidak ditemukan');
      if (order.status !== 'pending_payment') throw new Error('Order sudah dibayar atau tidak valid');
      
      const user = this.getCurrentUser();
      if (order.payment_method === 'ShipiPay') {
        if (user.balance < order.grand_total) {
          throw new Error('Saldo ShipiPay tidak mencukupi');
        }
        this.update('users', user.id, { balance: user.balance - order.grand_total });
      }
      
      this.update('orders', orderId, { status: 'to_ship' });
    },

    shipOrder(orderId) {
      const order = this.getById('orders', orderId);
      if (!order) throw new Error('Order tidak ditemukan');
      if (order.status !== 'to_ship') throw new Error('Order tidak dapat dikirim (Status saat ini bukan "Perlu Dikirim")');

      this.update('orders', orderId, { status: 'to_receive' });
    },

    receiveOrder(orderId) {
      const order = this.getById('orders', orderId);
      if (!order) throw new Error('Order tidak ditemukan');
      if (order.status !== 'to_receive') throw new Error('Order belum dikirim');

      this.update('orders', orderId, { status: 'completed' });

      // Transfer money to seller shop balance
      const seller = this.getTable('users').find(u => u.role === 'seller');
      if (seller) {
        this.update('users', seller.id, { balance: seller.balance + order.grand_total });
      }
    },

    addReview(productId, rating, comment) {
      const user = this.getCurrentUser();
      
      const newReview = {
        product_id: parseInt(productId),
        user_id: user.id,
        username: user.username,
        rating: parseInt(rating),
        comment: comment,
        created_at: new Date().toISOString()
      };
      
      this.insert('reviews', newReview);

      // Recalculate product rating
      const reviews = this.getTable('reviews').filter(r => r.product_id === parseInt(productId));
      const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
      
      this.update('products', productId, { rating: parseFloat(avgRating.toFixed(1)) });
    },

    // Seller product actions
    addProduct(productData) {
      const newProduct = {
        shop_id: 1,
        sales_count: 0,
        rating: 5.0,
        image_url: generatePlaceholderSVG(productData.name, productData.categoryName || 'Fashion', '#5C258D', '#4389A2'),
        ...productData
      };
      // remove temporary field
      delete newProduct.categoryName;
      
      return this.insert('products', newProduct);
    }
  };

  window.ShipiDB = ShipiDB;
})();
