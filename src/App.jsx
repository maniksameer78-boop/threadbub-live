import React, { useEffect, useState } from 'react';
import { LANGUAGES, translate, translateCatalogValue } from './i18n.js';
import OtpVerification from './components/OtpVerification.jsx';
import PaymentCheckout from './components/PaymentCheckout.jsx';
import threadbubHero from './assets/threadbub-hero.png';

const PROFILE_LANGUAGES = LANGUAGES.map((language) => ({
  value: language.code,
  label: language.name,
}));

const DEFAULT_HOODIE_PHOTO =
  'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80';

const INITIAL_PRODUCTS = [
  {
    id: 1,
    name: 'Oversized Heavyweight Hoodie',
    price: 1599,
    stock: 35,
    brand: 'THREADBUB',
    fabric: 'Heavyweight cotton fleece',
    pattern: 'Solid',
    styleCode: 'TB-H001',
    sleeve: 'Full sleeve',
    sizes: ['S', 'M', 'L', 'XL'],
    variants: [
      {
        color: 'Midnight Black',
        photos: [
          'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80',
          'https://images.unsplash.com/photo-1578768079052-aa76e52ff62e?auto=format&fit=crop&w=600&q=80',
        ],
      },
      {
        color: 'Sage Green',
        photos: [
          'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=600&q=80',
        ],
      },
    ],
  },
  {
    id: 2,
    name: 'Urban Fleece Street Hoodie',
    price: 1699,
    stock: 22,
    brand: 'THREADBUB',
    fabric: 'Soft fleece',
    pattern: 'Solid',
    styleCode: 'TB-H002',
    sleeve: 'Full sleeve',
    sizes: ['S', 'M', 'L', 'XL'],
    variants: [
      {
        color: 'Sage Green',
        photos: [
          'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=600&q=80',
        ],
      },
      {
        color: 'Ivory Cream',
        photos: [
          'https://images.unsplash.com/photo-1578768079052-aa76e52ff62e?auto=format&fit=crop&w=600&q=80',
        ],
      },
    ],
  },
];

export default function App() {
  const [activePanel, setActivePanel] = useState('store'); // 'store' | 'admin'

  // Customer email authentication
  const [customer, setCustomer] = useState(() => {
    const saved = localStorage.getItem('hoodie_customer');
    return saved ? JSON.parse(saved) : null;
  });
  const [isEmailLoginOpen, setIsEmailLoginOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [profileAddress, setProfileAddress] = useState(() => customer?.address || '');
  const [profilePhone, setProfilePhone] = useState(() => customer?.phone || '');
  const [addressSaved, setAddressSaved] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState(
    () => {
      const savedLanguage = localStorage.getItem('hoodie_language');
      return PROFILE_LANGUAGES.find(
        (language) =>
          language.value === savedLanguage || language.label === savedLanguage,
      )?.value || 'en';
    },
  );
  const [isLanguageMenuOpen, setIsLanguageMenuOpen] = useState(false);
  const t = (text, values = {}) => translate(selectedLanguage, text, values);

  // Admin Passkey Auth
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [adminUsername, setAdminUsername] = useState('sameer1');
  const [passkey, setPasskey] = useState('');
  const [adminError, setAdminError] = useState('');
  const [credentialUsername, setCredentialUsername] = useState('');
  const [credentialPasskey, setCredentialPasskey] = useState('');

  // Store Data
  const [products, setProducts] = useState(() => {
    const saved = localStorage.getItem('hoodie_products_v2');
    return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
  });

  const [orders, setOrders] = useState(() => {
    const saved = localStorage.getItem('hoodie_orders_v2');
    return saved ? JSON.parse(saved) : [];
  });
  const [storeInfo, setStoreInfo] = useState({ aboutUs: '', contactDetails: '' });
  const [storeInfoDraft, setStoreInfoDraft] = useState({ aboutUs: '', contactDetails: '' });
  const [isStoreInfoSaving, setIsStoreInfoSaving] = useState(false);

  // Customer Selection State per productId: { colorIndex, photoIndex, size }
  const [selections, setSelections] = useState({});
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutItems, setCheckoutItems] = useState([]);
  const [checkoutPayment, setCheckoutPayment] = useState('');
  const [checkoutStep, setCheckoutStep] = useState('choice');
  const [editingProductId, setEditingProductId] = useState(null);

  // --- ADMIN NEW HOODIE FORM STATE (Multi-Color + Multi-Photo) ---
  const [hoodieName, setHoodieName] = useState('');
  const [hoodiePrice, setHoodiePrice] = useState('');
  const [hoodieStock, setHoodieStock] = useState('25');
  const [hoodieSizes, setHoodieSizes] = useState(['S', 'M', 'L', 'XL']);
  const [hoodieBrand, setHoodieBrand] = useState('THREADBUB');
  const [hoodieFabric, setHoodieFabric] = useState('');
  const [hoodiePattern, setHoodiePattern] = useState('Solid');
  const [hoodieStyleCode, setHoodieStyleCode] = useState('');
  const [hoodieSleeve, setHoodieSleeve] = useState('Full sleeve');

  const [variantsDraft, setVariantsDraft] = useState([
    { color: 'Black', photos: [DEFAULT_HOODIE_PHOTO] },
  ]);
  const [activeDraftVariantIdx, setActiveDraftVariantIdx] = useState(0);
  const [newColorName, setNewColorName] = useState('');
  const [photoUrlInput, setPhotoUrlInput] = useState('');

  useEffect(() => {
    localStorage.setItem('hoodie_products_v2', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('hoodie_orders_v2', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    if (customer) {
      localStorage.setItem('hoodie_customer', JSON.stringify(customer));
    } else {
      localStorage.removeItem('hoodie_customer');
    }
  }, [customer]);

  useEffect(() => {
    localStorage.setItem('hoodie_language', selectedLanguage);
    document.documentElement.lang = selectedLanguage;
    document.documentElement.dir = selectedLanguage === 'ur' ? 'rtl' : 'ltr';
  }, [selectedLanguage]);

  useEffect(() => {
    const loadProducts = async () => {
      try {
        const response = await fetch('/api/products');
        if (!response.ok) return;
        const data = await response.json();
        if (!Array.isArray(data)) return;
        const serverProducts = data.map((product) => ({
          ...product,
          id: product._id || product.id,
        }));
        setProducts((currentProducts) => {
          const merged = new Map();
          [...INITIAL_PRODUCTS, ...currentProducts, ...serverProducts].forEach((product) => {
            merged.set(String(product.id), product);
          });
          return [...merged.values()];
        });
      } catch {
        // Keep the local demo catalog when MongoDB is not configured yet.
      }
    };
    loadProducts();
  }, []);

  useEffect(() => {
    if (!isAdminUnlocked) return;

    const loadOrders = async () => {
      try {
        const token = localStorage.getItem('admin_token');
        const response = await fetch('/api/admin/orders', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) return;
        const data = await response.json();
        if (Array.isArray(data)) {
          setOrders(
            data.map((order) => ({
              ...order,
              id: order.orderCode || order._id,
              backendId: order._id,
              customerEmail: order.customerEmail,
              createdAt: order.createdAt
                ? new Date(order.createdAt).toLocaleString('en-IN')
                : '',
            })),
          );
        }
      } catch {
        // Keep local order data available if the backend is offline.
      }
    };
    loadOrders();
  }, [isAdminUnlocked]);

  useEffect(() => {
    let isCurrent = true;
    const loadStoreInfo = async () => {
      try {
        const response = await fetch('/api/store-info');
        if (!response.ok) {
          throw new Error(`Could not load store information (${response.status}).`);
        }
        const data = await response.json();
        const loadedInfo = {
          aboutUs: typeof data.aboutUs === 'string' ? data.aboutUs : '',
          contactDetails: typeof data.contactDetails === 'string' ? data.contactDetails : '',
        };
        if (isCurrent) {
          setStoreInfo(loadedInfo);
          setStoreInfoDraft(loadedInfo);
        }
      } catch (error) {
        console.error('Could not load store information:', error);
      }
    };
    loadStoreInfo();
    return () => {
      isCurrent = false;
    };
  }, []);

  // Helper to get current selection for a product card
  const getProductSelection = (product) => {
    const current = selections[product.id] || {};
    const colorIdx =
      typeof current.colorIndex === 'number' && product.variants[current.colorIndex]
        ? current.colorIndex
        : 0;
    const activeVariant = product.variants[colorIdx] || {
      color: 'Standard',
      photos: [DEFAULT_HOODIE_PHOTO],
    };
    const photoList =
      activeVariant.photos && activeVariant.photos.length > 0
        ? activeVariant.photos
        : [DEFAULT_HOODIE_PHOTO];
    const photoIdx =
      typeof current.photoIndex === 'number' && photoList[current.photoIndex]
        ? current.photoIndex
        : 0;
    const availableSizes =
      product.sizes && product.sizes.length > 0 ? product.sizes : ['S', 'M', 'L', 'XL'];
    const size =
      availableSizes.includes(current.size) ? current.size : availableSizes[0];

    return {
      colorIdx,
      activeVariant,
      photoList,
      photoIdx,
      activePhoto: photoList[photoIdx],
      size,
    };
  };

  // --- CUSTOMER HANDLERS ---
  const handleCustomerVerified = (data) => {
    localStorage.setItem('customer_token', data.token);
    setCustomer({ email: data.email, address: '', phone: '' });
    setProfileAddress('');
    setProfilePhone('');
    setIsEmailLoginOpen(false);
  };

  const handleAddToCart = (product) => {
    const { activeVariant, activePhoto, size } = getProductSelection(product);
    const chosenColor = activeVariant.color;

    setCart((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.id === product.id &&
          item.color === chosenColor &&
          item.size === size
      );
      if (idx > -1) {
        const copy = [...prev];
        copy[idx].qty += 1;
        return copy;
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: product.price,
          color: chosenColor,
          size,
          image: activePhoto,
          qty: 1,
        },
      ];
    });
    setIsCartOpen(true);
  };

  const handleBuyNow = (product) => {
    if (!customer) {
      setIsEmailLoginOpen(true);
      return;
    }
    const { activeVariant, activePhoto, size } = getProductSelection(product);
    setCheckoutItems([{
      id: product.id,
      name: product.name,
      price: product.price,
      color: activeVariant.color,
      size,
      image: activePhoto,
      qty: 1,
    }]);
    setCheckoutPayment('');
    setCheckoutStep('choice');
    setIsCheckoutOpen(true);
  };

  const updateCartQty = (idx, delta) => {
    setCart((prev) =>
      prev
        .map((item, i) => (i === idx ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const placeOrder = async (itemsToOrder = cart, paymentMethod = 'COD', clearCart = false) => {
    if (!customer) {
      setIsEmailLoginOpen(true);
      return;
    }
    if (itemsToOrder.length === 0) return;

    const total = itemsToOrder.reduce((sum, item) => sum + item.price * item.qty, 0);
    const order = {
      id: `HD-${Math.floor(10000 + Math.random() * 90000)}`,
      customerEmail: customer.email,
      shippingAddress: customer.address || '',
      items: itemsToOrder,
      total,
      paymentMethod,
      status: 'Pending',
      createdAt: new Date().toLocaleString('en-IN'),
    };

    const customerToken = localStorage.getItem('customer_token');
    if (customerToken) {
      try {
        const response = await fetch('/api/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${customerToken}`,
          },
          body: JSON.stringify({
            items: itemsToOrder,
            shippingAddress: customer.address || '',
            paymentMethod,
          }),
        });
        if (response.ok) {
          const savedOrder = await response.json();
          setOrders((prev) => [
            {
              ...savedOrder,
              id: savedOrder.orderCode || savedOrder._id,
              backendId: savedOrder._id,
              customerEmail: savedOrder.customerEmail,
              paymentMethod: savedOrder.paymentMethod,
              createdAt: new Date(savedOrder.createdAt).toLocaleString('en-IN'),
            },
            ...prev,
          ]);
        } else {
          setOrders((prev) => [order, ...prev]);
        }
      } catch {
        setOrders((prev) => [order, ...prev]);
      }
    } else {
      setOrders((prev) => [order, ...prev]);
    }
    if (clearCart) setCart([]);
    setIsCartOpen(false);
    setIsCheckoutOpen(false);
    alert(t('Order confirmed! Order ID: {id}', { id: order.id }));
  };

  const handlePaymentSuccess = (savedOrder) => {
    setOrders((previousOrders) => [
      {
        ...savedOrder,
        id: savedOrder.orderCode || savedOrder._id,
        backendId: savedOrder._id,
        createdAt: new Date(savedOrder.createdAt).toLocaleString('en-IN'),
      },
      ...previousOrders,
    ]);
    setIsCheckoutOpen(false);
    alert(t('Payment verified! Order ID: {id}', {
      id: savedOrder.orderCode || savedOrder._id,
    }));
  };

  const handleCancelOrder = async (order) => {
    if (!['Pending', 'Confirmed', 'Shipped'].includes(order.status)) return;
    if (!window.confirm('Kya aap ye order cancel karna chahte hain?')) return;

    const token = localStorage.getItem('customer_token');
    if (order.backendId && token) {
      try {
        const response = await fetch(`/api/customer/orders/${order.backendId}/cancel`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!response.ok) {
          alert(t(data.message || 'This order cannot be cancelled.'));
          return;
        }
      } catch (error) {
        alert(t(error.message || 'Could not connect to the backend. Check that it is running on port 5000.'));
        return;
      }
    } else if (order.backendId) {
      alert(t('Please verify your email before cancelling an order.'));
      return;
    }
    setOrders((prev) =>
      prev.map((item) => item.id === order.id ? { ...item, status: 'Cancelled' } : item)
    );
  };

  // --- ADMIN PASSKEY & VARIANT/PHOTO HANDLERS ---
  const handlePasskeyLogin = async (e) => {
    e.preventDefault();

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: adminUsername.trim(),
          passkey: passkey.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.token) {
        setAdminError(t(data.message || 'Incorrect admin credentials.'));
        return;
      }

      localStorage.setItem('admin_token', data.token);
      setIsAdminUnlocked(true);
      setAdminError('');
      setPasskey('');
    } catch {
      setAdminError(t('Could not connect to the backend. Check that it is running on port 5000.'));
    }
  };

  const handleUpdateCredentials = async (e) => {
    e.preventDefault();
    const username = credentialUsername.trim();
    const passkey = credentialPasskey.trim();
    if (!username && !passkey) {
      alert(t('Enter a new username or password.'));
      return;
    }

    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch('/api/admin/credentials', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username,
          passkey,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        alert(t(data.message || 'Credentials could not be updated.'));
        return;
      }
      alert(t(data.message));
      if (username) setAdminUsername(username);
      localStorage.removeItem('admin_token');
      setCredentialPasskey('');
      setCredentialUsername('');
      setIsAdminUnlocked(false);
    } catch {
      alert(t('Could not connect to the backend. Check that it is running on port 5000.'));
    }
  };

  const handleSaveStoreInfo = async (e) => {
    e.preventDefault();
    setIsStoreInfoSaving(true);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch('/api/admin/store-info', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(storeInfoDraft),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Could not save store information.');
      }
      const savedInfo = {
        aboutUs: data.aboutUs,
        contactDetails: data.contactDetails,
      };
      setStoreInfo(savedInfo);
      setStoreInfoDraft(savedInfo);
      alert(t('Store information saved.'));
    } catch (error) {
      alert(t(error.message || 'Could not save store information.'));
    } finally {
      setIsStoreInfoSaving(false);
    }
  };

  const handleAddColorVariant = () => {
    const trimmed = newColorName.trim();
    if (!trimmed) return;
    const exists = variantsDraft.some(
      (v) => v.color.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      alert(t('This color has already been added.'));
      return;
    }
    const next = [...variantsDraft, { color: trimmed, photos: [DEFAULT_HOODIE_PHOTO] }];
    setVariantsDraft(next);
    setActiveDraftVariantIdx(next.length - 1);
    setNewColorName('');
  };

  const handleRemoveColorVariant = (idxToRemove) => {
    if (variantsDraft.length <= 1) {
      alert(t('At least one color variant is required.'));
      return;
    }
    const next = variantsDraft.filter((_, idx) => idx !== idxToRemove);
    setVariantsDraft(next);
    setActiveDraftVariantIdx(0);
  };

  const handleAddPhotoUrl = () => {
    const cleanUrl = photoUrlInput.trim();
    if (!cleanUrl) return;
    setVariantsDraft((prev) =>
      prev.map((variant, idx) =>
        idx === activeDraftVariantIdx
          ? { ...variant, photos: [...variant.photos, cleanUrl] }
          : variant
      )
    );
    setPhotoUrlInput('');
  };

  const handleUploadPhotoFiles = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setVariantsDraft((prev) =>
            prev.map((variant, idx) =>
              idx === activeDraftVariantIdx
                ? { ...variant, photos: [...variant.photos, reader.result] }
                : variant
            )
          );
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleRemovePhoto = (photoIdxToRemove) => {
    setVariantsDraft((prev) =>
      prev.map((variant, idx) => {
        if (idx !== activeDraftVariantIdx) return variant;
        const filtered = variant.photos.filter((_, pIdx) => pIdx !== photoIdxToRemove);
        return {
          ...variant,
          photos: filtered.length > 0 ? filtered : [DEFAULT_HOODIE_PHOTO],
        };
      })
    );
  };

  const handleEditHoodie = (product) => {
    setEditingProductId(product.id);
    setHoodieName(product.name || '');
    setHoodiePrice(String(product.price || ''));
    setHoodieStock(String(product.stock ?? 25));
    setHoodieSizes(product.sizes?.length ? product.sizes : ['S', 'M', 'L', 'XL']);
    setHoodieBrand(product.brand || 'THREADBUB');
    setHoodieFabric(product.fabric || '');
    setHoodiePattern(product.pattern || 'Solid');
    setHoodieStyleCode(product.styleCode || '');
    setHoodieSleeve(product.sleeve || 'Full sleeve');
    setVariantsDraft(product.variants?.length
      ? product.variants.map((variant) => ({
          color: variant.color,
          photos: variant.photos?.length ? variant.photos : [DEFAULT_HOODIE_PHOTO],
        }))
      : [{ color: 'Black', photos: [DEFAULT_HOODIE_PHOTO] }]);
    setActiveDraftVariantIdx(0);
  };

  const handlePublishHoodie = async (e) => {
    e.preventDefault();
    if (!hoodieName.trim() || !hoodiePrice) return;
    if (hoodieSizes.length === 0) {
      alert(t('Select at least one size.'));
      return;
    }

    const cleanVariants = variantsDraft.map((v) => ({
      color: v.color.trim() || 'Classic',
      photos: v.photos.length > 0 ? v.photos : [DEFAULT_HOODIE_PHOTO],
    }));

    const newItem = {
      id: Date.now(),
      name: hoodieName.trim(),
      price: Number(hoodiePrice),
      stock: Number(hoodieStock) || 20,
      brand: hoodieBrand.trim() || 'THREADBUB',
      fabric: hoodieFabric.trim() || 'Not specified',
      pattern: hoodiePattern.trim() || 'Solid',
      styleCode: hoodieStyleCode.trim() || 'Not specified',
      sleeve: hoodieSleeve.trim() || 'Full sleeve',
      sizes: hoodieSizes,
      variants: cleanVariants,
    };

    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(editingProductId ? `/api/products/${editingProductId}` : '/api/products', {
        method: editingProductId ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newItem),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Could not save hoodie.');
      }
      const normalized = { ...data, id: data._id || data.id };
      setProducts((prev) => editingProductId
        ? prev.map((product) => String(product.id) === String(editingProductId) ? normalized : product)
        : [normalized, ...prev]);
    } catch (error) {
      alert(t(error.message || 'Could not connect to the backend. Check that it is running on port 5000.'));
      return;
    }
    setHoodieName('');
    setHoodiePrice('');
    setHoodieStock('25');
    setHoodieSizes(['S', 'M', 'L', 'XL']);
    setVariantsDraft([{ color: 'Black', photos: [DEFAULT_HOODIE_PHOTO] }]);
    setActiveDraftVariantIdx(0);
    setEditingProductId(null);
    alert(editingProductId ? t('Update Hoodie') : t('Hoodie added to the store with multiple colors and photos.'));
  };

  const handleOrderStatusChange = async (orderId, backendId, nextStatus) => {
    const currentOrder = orders.find((order) => order.id === orderId);
    if (!currentOrder || currentOrder.status === 'Cancelled') return;

    const token = localStorage.getItem('admin_token');
    if (backendId) {
      try {
        const response = await fetch(`/api/admin/orders/${backendId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        });
        const data = await response.json();
        if (!response.ok) {
          if (response.status === 409) {
            setOrders((prev) =>
              prev.map((order) => order.id === orderId ? { ...order, status: 'Cancelled' } : order)
            );
          }
          alert(t(data.message || 'Could not update order status.'));
          return;
        }
      } catch (error) {
        alert(t(error.message || 'Could not connect to the backend. Check that it is running on port 5000.'));
        return;
      }
    }
    setOrders((prev) =>
      prev.map((ord) => (ord.id === orderId ? { ...ord, status: nextStatus } : ord))
    );
  };

  const currentDraftVariant = variantsDraft[activeDraftVariantIdx] || variantsDraft[0];
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const myOrders = customer
    ? orders.filter((ord) => ord.customerEmail === customer.email)
    : [];
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visibleProducts = products.filter((product) =>
    `${product.name} ${(product.variants || []).map((variant) => variant.color).join(' ')}`
      .toLowerCase()
      .includes(normalizedSearch),
  );

  return (
    <div id="top" className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 bg-white">
        <div className="bg-black px-4 py-2.5 text-center text-[11px] font-bold tracking-[0.16em] text-white sm:text-xs">
          WELCOME TO THREADBUB
        </div>
        <div className="border-b border-slate-200">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-4 sm:px-6">
            <a
              href="#top"
              onClick={() => setActivePanel('store')}
              className="shrink-0 text-[1.35rem] font-black tracking-[-0.06em] text-black sm:text-2xl"
              aria-label="Threadbub home"
            >
              THREADBUB
            </a>

            <div className="order-3 flex w-full min-w-0 items-center gap-2 sm:order-2 sm:w-56">
              <label className="flex min-w-0 flex-1 items-center gap-2 border-b border-slate-400 px-1 py-2">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5 shrink-0 text-slate-700">
                  <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.5" />
                  <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <input
                  type="search"
                  aria-label={t('Search hoodies')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('Search by name or color')}
                  className="min-w-0 w-full bg-transparent text-sm outline-none placeholder:text-slate-500"
                />
              </label>
              {searchQuery && (
                <button
                  type="button"
                  aria-label={t('Clear')}
                  onClick={() => setSearchQuery('')}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm text-slate-600 hover:bg-slate-100"
                >
                  ×
                </button>
              )}
            </div>

            <div className="order-2 ml-auto flex shrink-0 items-center gap-3 sm:order-3 sm:gap-4">
              <div className="relative shrink-0">
                <button
                  type="button"
                  aria-label={t('Language')}
                  aria-expanded={isLanguageMenuOpen}
                  onClick={() => setIsLanguageMenuOpen((isOpen) => !isOpen)}
                  className="flex items-center gap-1 py-2 text-xs font-medium text-slate-800 hover:text-black sm:text-sm"
                >
                  {PROFILE_LANGUAGES.find((language) => language.value === selectedLanguage)?.label || 'English'}
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                    <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {isLanguageMenuOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 max-h-80 w-44 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
                    {PROFILE_LANGUAGES.map((language) => (
                      <button
                        key={language.value}
                        type="button"
                        aria-pressed={selectedLanguage === language.value}
                        onClick={() => {
                          setSelectedLanguage(language.value);
                          setIsLanguageMenuOpen(false);
                        }}
                        className={`w-full rounded-md px-3 py-2 text-left text-sm hover:bg-slate-100 ${
                          selectedLanguage === language.value
                            ? 'bg-slate-100 font-semibold text-slate-950'
                            : 'text-slate-700'
                        }`}
                      >
                        {language.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                aria-label={customer ? t('Profile') : t('Login')}
                title={customer ? t('Profile') : t('Login')}
                onClick={() => customer ? setIsProfileOpen(true) : setIsEmailLoginOpen(true)}
                className="flex h-9 w-8 shrink-0 items-center justify-center text-slate-800 transition hover:text-black"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6">
                  <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.35" />
                  <path d="M5.5 20v-1.5a6.5 6.5 0 0 1 13 0V20z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
                </svg>
              </button>

              {activePanel === 'store' && (
                <button
                  type="button"
                  aria-label={t('Admin Panel')}
                  title={t('Admin Panel')}
                  onClick={() => setActivePanel('admin')}
                  className="flex h-7 w-4 shrink-0 items-center justify-center text-slate-500 transition hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-4 w-4">
                    <path d="m6 3 5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}

              {activePanel === 'store' && (
                <button
                  type="button"
                  aria-label={t('Cart ({count})', { count: cartCount })}
                  title={t('Cart ({count})', { count: cartCount })}
                  onClick={() => setIsCartOpen(true)}
                  className="relative flex h-9 w-8 shrink-0 items-center justify-center text-slate-800 transition hover:text-black"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6">
                    <path d="M5 8h14l1 13H4L5 8Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
                    <path d="M9 8V6a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
                  </svg>
                  {cartCount > 0 && (
                    <span className="absolute -right-1 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-black px-1 text-[10px] font-bold text-white">
                      {cartCount}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>

          <nav aria-label="Main navigation" className="flex min-h-11 items-center justify-center gap-6 border-t border-slate-100 px-4 text-[11px] font-bold tracking-widest sm:gap-9 sm:text-xs">
            {activePanel === 'store' ? (
              <>
                <button
                  type="button"
                  onClick={() => document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })}
                  className="border-b border-black py-2 text-black"
                >
                  SHOP
                </button>
                <a href="#about" className="py-2 text-slate-700 transition hover:text-black">
                  {t('About Us')}
                </a>
                <a href="#contact" className="py-2 text-slate-700 transition hover:text-black">
                  {t('Contact')}
                </a>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setActivePanel('store')}
                className="py-2 text-slate-700 transition hover:text-black"
              >
                {t('Customer Panel')}
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* ==================== CUSTOMER PANEL ==================== */}
      {activePanel === 'store' && (
        <main className="mx-auto max-w-7xl space-y-12 px-4 py-6 sm:px-6 lg:py-8">
          <section aria-label="Threadbub hoodie collection" className="relative isolate overflow-hidden bg-slate-100">
            <img
              src={threadbubHero}
              alt="Colorful hoodies displayed on a clothing rack"
              className="h-90 w-full object-cover object-[center_45%] sm:h-110 lg:h-130"
            />
            <div className="absolute inset-0 bg-linear-to-r from-black/65 via-black/20 to-transparent" />
            <div className="absolute inset-y-0 left-0 flex max-w-xl flex-col items-start justify-center px-6 text-white sm:px-12">
              <p className="text-xs font-bold tracking-[0.28em] sm:text-sm">THREADBUB</p>
              <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">
                {t('Hoodies Collection')}
              </h1>
              <p className="mt-3 max-w-md text-sm leading-6 text-white/90 sm:text-base">
                {t('Browse hoodie colors and photos, choose a size, and place your order.')}
              </p>
              <button
                type="button"
                onClick={() => document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })}
                className="mt-6 border border-white px-5 py-3 text-xs font-bold tracking-[0.14em] transition hover:bg-white hover:text-black"
              >
                {t('Hoodies Collection')}
              </button>
            </div>
          </section>

          <section id="collection" className="scroll-mt-40">
            <div className="mb-6">
              <h2 className="text-3xl font-extrabold text-slate-900">{t('Hoodies Collection')}</h2>
              <p className="mt-1 text-slate-600">
                {t('Browse hoodie colors and photos, choose a size, and place your order.')}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleProducts.map((product) => {
                const { activeVariant, activePhoto } = getProductSelection(product);

                return (
                  <article
                    key={product.id}
                    className="cursor-pointer bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    onClick={() => setSelectedProductId(product.id)}
                  >
                    <div className="bg-slate-100">
                      <img
                        src={activePhoto}
                        alt={`${translateCatalogValue(selectedLanguage, product.name)} - ${translateCatalogValue(selectedLanguage, activeVariant.color)}`}
                        className="w-full h-64 object-cover"
                      />
                    </div>
                    <div className="p-5">
                      <h2 className="text-lg font-bold text-slate-900">
                        {translateCatalogValue(selectedLanguage, product.name)}
                      </h2>
                      <p className="mt-2 text-xl font-black text-slate-900">₹{product.price}</p>
                    </div>
                  </article>
                );
              })}
            </div>
            {visibleProducts.length === 0 && (
              <p className="mt-6 text-sm text-slate-500">
                {t('No hoodies found for this search.')}
              </p>
            )}
          </section>

          <footer className="grid gap-8 border-t border-slate-200 py-8 sm:grid-cols-2">
            <section id="about" className="scroll-mt-40">
              <h2 className="text-sm font-black tracking-[0.14em] text-slate-900">THREADBUB</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
                {storeInfo.aboutUs || t('Browse and order hoodies in different colors and sizes at THREADBUB.')}
              </p>
              <div className="mt-3 text-xs leading-5 text-slate-600">
                <p>Built together by</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2">
                  <a
                    href="https://github.com/maniksameer78-boop"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2 hover:text-slate-900"
                  >
                    @maniksameer78-boop
                  </a>
                  <span>&amp;</span>
                  <a
                    href="https://github.com/ravinagurjar3187-del"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2 hover:text-slate-900"
                  >
                    @ravinagurjar3187-del
                  </a>
                </p>
              </div>
            </section>
            <section id="contact" className="scroll-mt-40">
              <h2 className="text-sm font-black tracking-[0.14em] text-slate-900">{t('Contact')}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {storeInfo.contactDetails || t('Store contact details are not available yet.')}
              </p>
            </section>
          </footer>
        </main>
      )}

      {/* ==================== ADMIN PANEL ==================== */}
      {activePanel === 'admin' && (
        <main className="max-w-6xl mx-auto px-4 py-10">
          {!isAdminUnlocked ? (
            <div className="max-w-md mx-auto bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
              <h1 className="text-2xl font-extrabold text-slate-900">{t('Admin Login')}</h1>
              <p className="text-sm text-slate-600 mt-1">
                {t('Enter your username, password, and API key to open the admin panel.')}
              </p>

              <form onSubmit={handlePasskeyLogin} className="mt-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    {t('Username')}
                  </label>
                  <input
                    type="text"
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder={t('Enter username')}
                    className="mt-1.5 w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-slate-900 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    {t('Passkey')}
                  </label>
                  <input
                    type="password"
                    value={passkey}
                    onChange={(e) => setPasskey(e.target.value)}
                    placeholder={t('Enter password')}
                    className="mt-1.5 w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-slate-900 outline-none"
                    required
                  />
                </div>
                {adminError && (
                  <p className="text-xs font-medium text-rose-600">{adminError}</p>
                )}
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm"
                >
                  {t('Unlock Admin Panel')}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center justify-between">
                <div>
                  <h1 className="text-xl font-extrabold text-slate-900">{t('Admin Dashboard')}</h1>
                  <p className="text-xs text-slate-500">
                    {t('Add hoodies with multiple colors and photos, or manage orders.')}
                  </p>
                </div>
                <button
                  onClick={() => {
                    localStorage.removeItem('admin_token');
                    setIsAdminUnlocked(false);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100"
                >
                  {t('Lock Admin')}
                </button>
              </div>

              <form
                onSubmit={handleUpdateCredentials}
                className="bg-white p-5 rounded-2xl border border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700">{t('Admin Username')}</label>
                  <input
                    type="text"
                    value={credentialUsername}
                    onChange={(e) => setCredentialUsername(e.target.value)}
                    placeholder={t('Leave blank to keep current')}
                    className="mt-1.5 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">{t('New Password')}</label>
                  <input
                    type="password"
                    value={credentialPasskey}
                    onChange={(e) => setCredentialPasskey(e.target.value)}
                    placeholder={t('Leave blank to keep current')}
                    className="mt-1.5 w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold"
                >
                  {t('Update Credentials')}
                </button>
              </form>

              <form
                onSubmit={handleSaveStoreInfo}
                className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4"
              >
                <h2 className="text-lg font-bold text-slate-900">{t('Edit Store Information')}</h2>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">{t('About Us')}</label>
                  <textarea
                    value={storeInfoDraft.aboutUs}
                    onChange={(e) =>
                      setStoreInfoDraft((current) => ({ ...current, aboutUs: e.target.value }))
                    }
                    maxLength={5000}
                    rows={4}
                    placeholder={t('Describe your store')}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">{t('Contact')}</label>
                  <textarea
                    value={storeInfoDraft.contactDetails}
                    onChange={(e) =>
                      setStoreInfoDraft((current) => ({ ...current, contactDetails: e.target.value }))
                    }
                    maxLength={5000}
                    rows={3}
                    placeholder={t('Add your store contact details here.')}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isStoreInfoSaving}
                  className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {isStoreInfoSaving ? t('Saving...') : t('Save Store Information')}
                </button>
              </form>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Add Hoodie with Multiple Colors & Photos */}
                <form
                  onSubmit={handlePublishHoodie}
                  className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
                >
                  <h2 className="text-lg font-bold text-slate-900">
                    {t('Add Hoodie (Colors & Photos)')}
                  </h2>

                  <input
                    type="text"
                    placeholder={t('Hoodie Name (e.g. Heavyweight Drop Shoulder Hoodie)')}
                    value={hoodieName}
                    onChange={(e) => setHoodieName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    required
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <input type="text" value={hoodieBrand} onChange={(e) => setHoodieBrand(e.target.value)} placeholder={t('Brand')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                    <input type="text" value={hoodieFabric} onChange={(e) => setHoodieFabric(e.target.value)} placeholder={t('Fabric')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                    <input type="text" value={hoodiePattern} onChange={(e) => setHoodiePattern(e.target.value)} placeholder={t('Pattern')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                    <input type="text" value={hoodieStyleCode} onChange={(e) => setHoodieStyleCode(e.target.value)} placeholder={t('Style Code')} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                    <input type="text" value={hoodieSleeve} onChange={(e) => setHoodieSleeve(e.target.value)} placeholder={t('Sleeve')} className="col-span-2 w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      placeholder={t('Price (₹)')}
                      value={hoodiePrice}
                      onChange={(e) => setHoodiePrice(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                      min="1"
                      required
                    />
                    <input
                      type="number"
                      placeholder={t('Stock')}
                      value={hoodieStock}
                      onChange={(e) => setHoodieStock(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                      min="0"
                    />
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-slate-700 mb-2">
                      {t('Available Sizes')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {['S', 'M', 'L', 'XL', 'XXL'].map((sizeOption) => (
                        <label
                          key={sizeOption}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            hoodieSizes.includes(sizeOption)
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={hoodieSizes.includes(sizeOption)}
                            onChange={(e) =>
                              setHoodieSizes((prev) =>
                                e.target.checked
                                  ? [...prev, sizeOption]
                                  : prev.filter((size) => size !== sizeOption)
                              )
                            }
                            className="sr-only"
                          />
                          {sizeOption}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-4">
                    <p className="text-sm font-semibold text-slate-700 mb-2">{t('Color Variants')}</p>
                    <div className="flex flex-wrap gap-2">
                      {variantsDraft.map((variant, idx) => (
                        <button
                          key={`${variant.color}-${idx}`}
                          type="button"
                          onClick={() => setActiveDraftVariantIdx(idx)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                            activeDraftVariantIdx === idx
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {translateCatalogValue(selectedLanguage, variant.color)}
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-2 mt-3">
                      <input
                        type="text"
                        placeholder={t('New color name')}
                        value={newColorName}
                        onChange={(e) => setNewColorName(e.target.value)}
                        className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                      <button
                        type="button"
                        onClick={handleAddColorVariant}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                      >
                        {t('Add Color')}
                      </button>
                    </div>
                  </div>

                  {currentDraftVariant && (
                    <div className="border-t border-slate-200 pt-4">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-sm font-semibold text-slate-700">
                          {t('Photos for {color}', { color: translateCatalogValue(selectedLanguage, currentDraftVariant.color) })}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleRemoveColorVariant(activeDraftVariantIdx)}
                          className="text-xs font-semibold text-rose-600"
                        >
                          {t('Remove Color')}
                        </button>
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {currentDraftVariant.photos.map((photo, photoIdx) => (
                          <div key={`${photo}-${photoIdx}`} className="relative">
                            <img
                              src={photo}
                              alt={t('{color} preview {count}', {
                                color: translateCatalogValue(selectedLanguage, currentDraftVariant.color),
                                count: photoIdx + 1,
                              })}
                              className="w-full h-24 object-cover rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(photoIdx)}
                              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-white text-rose-600 text-xs font-bold shadow"
                              aria-label={t('Remove photo')}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex gap-2 mt-3">
                        <input
                          type="url"
                          placeholder={t('Photo URL')}
                          value={photoUrlInput}
                          onChange={(e) => setPhotoUrlInput(e.target.value)}
                          className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                        />
                        <button
                          type="button"
                          onClick={handleAddPhotoUrl}
                          className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                        >
                          {t('Add URL')}
                        </button>
                      </div>

                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleUploadPhotoFiles}
                        className="mt-3 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
                  >
                    {editingProductId ? t('Update Hoodie') : t('Publish Hoodie')}
                  </button>
                </form>

                <section className="bg-white p-6 rounded-2xl border border-slate-200">
                  <h2 className="text-lg font-bold text-slate-900 mb-4">
                    {t('Edit Customer Products')} ({products.length})
                  </h2>
                  <div className="space-y-3 max-h-162.5 overflow-y-auto">
                    {products.map((product) => (
                      <div key={product.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                        <img
                          src={product.variants?.[0]?.photos?.[0] || DEFAULT_HOODIE_PHOTO}
                          alt={translateCatalogValue(selectedLanguage, product.name)}
                          className="h-16 w-16 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {translateCatalogValue(selectedLanguage, product.name)}
                          </p>
                          <p className="text-xs text-slate-500">₹{product.price} • {t('Stock')}: {product.stock}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleEditHoodie(product)}
                          className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700"
                        >
                          {t('Edit')}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Orders */}
                <section className="bg-white p-6 rounded-2xl border border-slate-200">
                  <h2 className="text-lg font-bold text-slate-900 mb-4">
                    {t('Customer Orders ({count})', { count: orders.length })}
                  </h2>
                  {orders.length === 0 ? (
                    <p className="text-sm text-slate-500">{t('There are no orders yet.')}</p>
                  ) : (
                    <div className="space-y-3 max-h-162.5 overflow-y-auto">
                      {orders.map((ord) => (
                        <div
                          key={ord.id}
                          className="p-4 rounded-xl bg-slate-50 border border-slate-200"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-bold text-sm text-slate-900">
                                {t('Order #{id} • ₹{total}', { id: ord.id, total: ord.total })}
                              </p>
                              <p className="text-xs text-slate-500">{ord.customerEmail}</p>
                              <p className="text-xs text-slate-400 mt-0.5">{ord.createdAt}</p>
                            </div>
                            <select
                              value={ord.status}
                              onChange={(e) =>
                                handleOrderStatusChange(ord.id, ord.backendId, e.target.value)
                              }
                              disabled={ord.status === 'Cancelled'}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                            >
                              <option value="Pending">{t('Pending')}</option>
                              <option value="Confirmed">{t('Confirmed')}</option>
                              <option value="Shipped">{t('Shipped')}</option>
                              <option value="Delivered">{t('Delivered')}</option>
                              <option value="Cancelled">{t('Cancelled')}</option>
                            </select>
                          </div>
                          <p className="text-xs text-slate-600 mt-3">
                            {ord.items
                              .map((item) => t('{name} ({color}, {size}) ×{qty}', {
                                name: translateCatalogValue(selectedLanguage, item.name),
                                color: translateCatalogValue(selectedLanguage, item.color),
                                size: item.size,
                                qty: item.qty,
                              }))
                              .join(', ')}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}
        </main>
      )}

      {selectedProductId !== null && (() => {
        const product = products.find((item) => item.id === selectedProductId);
        if (!product) return null;
        const {
          activeVariant,
          photoList,
          activePhoto,
          size,
          colorIdx,
          photoIdx,
        } = getProductSelection(product);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
            <button
              type="button"
              onClick={() => setSelectedProductId(null)}
              className="absolute inset-0"
              aria-label={t('Close')}
            />
            <section className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-xl">
              <div className="sticky top-0 z-10 flex justify-end bg-white/95 p-3">
                <button
                  type="button"
                  onClick={() => setSelectedProductId(null)}
                  className="h-9 w-9 rounded-full bg-slate-100 text-xl text-slate-700"
                  aria-label={t('Close')}
                >
                  ×
                </button>
              </div>
              <div className="grid gap-6 px-5 pb-6 md:grid-cols-2">
                <div>
                  <img
                    src={activePhoto}
                    alt={`${translateCatalogValue(selectedLanguage, product.name)} - ${translateCatalogValue(selectedLanguage, activeVariant.color)}`}
                    className="h-105 w-full rounded-2xl bg-slate-100 object-cover"
                  />
                  {photoList.length > 1 && (
                    <div className="mt-3 flex gap-2 overflow-x-auto">
                      {photoList.map((photo, index) => (
                        <button
                          type="button"
                          key={photo}
                          onClick={() => setSelections((prev) => ({
                            ...prev,
                            [product.id]: { colorIndex: colorIdx, photoIndex: index, size },
                          }))}
                          className={`h-16 w-16 rounded-lg border-2 object-cover ${
                            photoIdx === index ? 'border-indigo-600' : 'border-transparent'
                          }`}
                        >
                          <img src={photo} alt="" className="h-full w-full rounded-md object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h2 className="text-2xl font-black text-slate-900">
                    {translateCatalogValue(selectedLanguage, product.name)}
                  </h2>
                  <p className="mt-2 text-2xl font-black text-slate-900">₹{product.price}</p>

                  <div className="mt-5">
                    <p className="mb-2 text-sm font-semibold text-slate-700">
                      {t('Color: {color}', { color: translateCatalogValue(selectedLanguage, activeVariant.color) })}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {product.variants.map((variant, index) => (
                        <button
                          type="button"
                          key={`${variant.color}-${index}`}
                          onClick={() => setSelections((prev) => ({
                            ...prev,
                            [product.id]: { colorIndex: index, photoIndex: 0, size },
                          }))}
                          className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                            colorIdx === index
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          {translateCatalogValue(selectedLanguage, variant.color)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5">
                    <p className="mb-2 text-sm font-semibold text-slate-700">{t('Select Size')}</p>
                    <div className="flex gap-2">
                      {(product.sizes?.length ? product.sizes : ['S', 'M', 'L', 'XL']).map((itemSize) => (
                        <button
                          type="button"
                          key={itemSize}
                          onClick={() => setSelections((prev) => ({
                            ...prev,
                            [product.id]: { colorIndex: colorIdx, photoIndex: photoIdx, size: itemSize },
                          }))}
                          className={`h-10 w-10 rounded-lg border text-sm font-bold ${
                            size === itemSize
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          {itemSize}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleBuyNow(product)}
                      className="rounded-xl bg-slate-900 py-3 text-sm font-bold text-white hover:bg-slate-800"
                    >
                      {t('Buy Now')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddToCart(product)}
                      className="rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white hover:bg-indigo-700"
                    >
                      {t('Add to Cart ({color} • {size})', {
                        color: translateCatalogValue(selectedLanguage, activeVariant.color),
                        size,
                      })}
                    </button>
                  </div>

                  <div className="mt-6 rounded-xl border border-slate-200 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="font-semibold text-slate-900">{t('Saved Address')}</p>
                      {addressSaved && <span className="text-xs font-medium text-emerald-700">{t('Saved')}</span>}
                    </div>
                    {customer ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setCustomer((prev) => prev ? { ...prev, address: profileAddress.trim() } : prev);
                          setAddressSaved(true);
                        }}
                        className="space-y-2"
                      >
                        <textarea
                          value={profileAddress}
                          onChange={(e) => {
                            setProfileAddress(e.target.value);
                            setAddressSaved(false);
                          }}
                          rows={3}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                          placeholder={t('Enter your delivery address')}
                        />
                        <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
                          {t('Save Address')}
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsEmailLoginOpen(true)}
                        className="text-sm font-semibold text-indigo-600"
                      >
                        {t('Login to save address')}
                      </button>
                    )}
                  </div>

                  <details className="mt-4 rounded-xl border border-slate-200 p-4">
                    <summary className="cursor-pointer font-semibold text-slate-900">{t('All Details')}</summary>
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                      <dt className="text-slate-500">{t('Brand')}</dt><dd>{product.brand || 'THREADBUB'}</dd>
                      <dt className="text-slate-500">{t('Fabric')}</dt><dd>{product.fabric || t('Not specified')}</dd>
                      <dt className="text-slate-500">{t('Pattern')}</dt><dd>{translateCatalogValue(selectedLanguage, product.pattern || 'Solid')}</dd>
                      <dt className="text-slate-500">{t('Style Code')}</dt><dd>{product.styleCode || t('Not specified')}</dd>
                      <dt className="text-slate-500">{t('Sleeve')}</dt><dd>{translateCatalogValue(selectedLanguage, product.sleeve || 'Full sleeve')}</dd>
                      <dt className="text-slate-500">{t('Stock')}</dt><dd>{product.stock}</dd>
                    </dl>
                  </details>
                </div>
              </div>
            </section>
          </div>
        );
      })()}

      {/* Customer Profile */}
      {isProfileOpen && customer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <button
            type="button"
            onClick={() => setIsProfileOpen(false)}
            className="absolute inset-0"
            aria-label={t('Close')}
          />
          <section className="relative max-h-[90vh] w-full max-w-lg space-y-5 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{t('Profile')}</h2>
                <p className="mt-1 text-sm text-slate-500">{customer.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 text-slate-700"
                aria-label={t('Close')}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setCustomer((prev) =>
                  prev
                    ? {
                        ...prev,
                        address: profileAddress.trim(),
                        phone: profilePhone.trim(),
                      }
                    : prev,
                );
                setAddressSaved(true);
              }}
              className="space-y-2"
            >
              <label htmlFor="profile-address" className="block text-sm font-semibold text-slate-700">
                {t('Address')}
              </label>
              <textarea
                id="profile-address"
                value={profileAddress}
                onChange={(e) => {
                  setProfileAddress(e.target.value);
                  setAddressSaved(false);
                }}
                placeholder={t('Enter your delivery address')}
                rows={3}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <label htmlFor="profile-phone" className="block pt-2 text-sm font-semibold text-slate-700">
                {t('Phone Number')}
              </label>
              <input
                id="profile-phone"
                type="tel"
                autoComplete="tel"
                value={profilePhone}
                onChange={(e) => {
                  setProfilePhone(e.target.value);
                  setAddressSaved(false);
                }}
                placeholder={t('Enter your phone number')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex items-center justify-between gap-3">
                {addressSaved && (
                  <span className="text-xs font-medium text-emerald-700">{t('Profile saved')}</span>
                )}
                <button
                  type="submit"
                  className="ml-auto rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  {t('Save Profile')}
                </button>
              </div>
            </form>

            <section className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">{t('My Orders')}</h3>
              {myOrders.length === 0 ? (
                <p className="text-sm text-slate-500">{t('You have not placed any orders yet.')}</p>
              ) : myOrders.map((ord) => (
                <div key={ord.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">{t('Order #{id} • ₹{total}', { id: ord.id, total: ord.total })}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {ord.items.map((item) => t('{name} ({color}, {size}) ×{qty}', {
                          name: translateCatalogValue(selectedLanguage, item.name),
                          color: translateCatalogValue(selectedLanguage, item.color),
                          size: item.size,
                          qty: item.qty,
                        })).join(', ')}
                      </p>
                      {ord.paymentMethod && (
                        <p className="mt-1 text-xs text-slate-500">
                          {t('Payment: {method}', {
                            method: t(ord.paymentMethod === 'COD' ? 'Cash on Delivery' : ord.paymentMethod),
                          })}
                        </p>
                      )}
                    </div>
                    <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800">
                      {t(ord.status)}
                    </span>
                  </div>
                  {!['Delivered', 'Cancelled'].includes(ord.status) && (
                    <button
                      type="button"
                      onClick={() => handleCancelOrder(ord)}
                      className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
                    >
                      {t('Cancel Order')}
                    </button>
                  )}
                </div>
              ))}
            </section>

            <section className="space-y-3 rounded-xl border border-slate-200 p-4">
              <h3 className="text-sm font-bold text-slate-900">
                RETURN & SIZE EXCHANGE POLICY – THREAD HUB
              </h3>
              <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-slate-600">
                <li>Size exchange requests must be raised within 3 days of delivery.</li>
                <li>Products must be unused, unwashed and in their original condition with all tags intact.</li>
                <li>Only one-time size exchange is allowed per order.</li>
                <li>Exchange is subject to size availability.</li>
                <li>Shipping charges for size exchanges will be borne by the customer.</li>
                <li>No refunds or returns for incorrect size selection.</li>
                <li>Wrong or damaged products will be resolved by Thread Hub after verification.</li>
              </ul>
            </section>

            <details className="rounded-xl border border-slate-200 p-3">
              <summary className="cursor-pointer text-sm font-semibold text-slate-800">
                {t('About Us')}
              </summary>
              <p className="mt-2 text-sm text-slate-600">
                {storeInfo.aboutUs || t('Browse and order hoodies in different colors and sizes at THREADBUB.')}
              </p>
              <div className="mt-3 text-xs leading-5 text-slate-600">
                <p>Built together by</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2">
                  <a
                    href="https://github.com/maniksameer78-boop"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2 hover:text-slate-900"
                  >
                    @maniksameer78-boop
                  </a>
                  <span>&amp;</span>
                  <a
                    href="https://github.com/ravinagurjar3187-del"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2 hover:text-slate-900"
                  >
                    @ravinagurjar3187-del
                  </a>
                </p>
              </div>
            </details>

            <details className="rounded-xl border border-slate-200 p-3">
              <summary className="cursor-pointer text-sm font-semibold text-slate-800">
                {t('Contact')}
              </summary>
              <p className="mt-2 text-sm text-slate-600">
                {storeInfo.contactDetails || t('Store contact details are not available yet.')}
              </p>
            </details>

            <button
              type="button"
              onClick={() => {
                setCustomer(null);
                setProfileAddress('');
                setProfilePhone('');
                setAddressSaved(false);
                setIsProfileOpen(false);
                localStorage.removeItem('customer_token');
              }}
              className="w-full rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100"
            >
              {t('Logout')}
            </button>
          </section>
        </div>
      )}

      {/* Customer email login modal */}
      {isEmailLoginOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <OtpVerification
            t={t}
            onVerified={handleCustomerVerified}
            onCancel={() => setIsEmailLoginOpen(false)}
          />
        </div>
      )}

      {/* Buy Now Checkout */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/40 p-4">
          <section className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-slate-900">
                {checkoutStep === 'payment' ? t('Payment Details') : t('Choose Payment')}
              </h2>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 text-slate-700"
                aria-label={t('Close')}
              >
                ×
              </button>
            </div>

            {checkoutStep === 'choice' ? (
              <div className="mt-5 space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutPayment('Pay Now');
                    setCheckoutStep('payment');
                  }}
                  className="w-full rounded-xl border border-slate-300 px-4 py-4 text-left font-bold text-slate-900 hover:border-indigo-600 hover:bg-indigo-50"
                >
                  {t('Pay Now')}
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutPayment('Cash on Delivery')}
                  className="w-full rounded-xl border border-slate-300 px-4 py-4 text-left font-bold text-slate-900 hover:border-indigo-600 hover:bg-indigo-50"
                >
                  {t('Cash on Delivery')}
                </button>

                {checkoutPayment === 'Cash on Delivery' && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                    <button
                      type="button"
                      onClick={() => placeOrder(checkoutItems, 'Cash on Delivery')}
                      className="mt-4 w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white"
                    >
                      {t('Order')}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-5">
                <PaymentCheckout
                  amountInRupees={checkoutItems.reduce(
                    (total, item) => total + Number(item.price || 0) * Number(item.qty || 0),
                    0,
                  )}
                  items={checkoutItems}
                  customer={customer}
                  t={t}
                  onSuccess={handlePaymentSuccess}
                  onCancel={() => {
                    setCheckoutPayment('');
                    setCheckoutStep('choice');
                  }}
                />
              </div>
            )}
          </section>
        </div>
      )}

      {/* Cart Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="absolute inset-0 bg-slate-950/40"
            aria-label={t('Close')}
          />
          <aside className="absolute right-0 top-0 h-full w-full max-w-md bg-white shadow-xl p-5 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h2 className="text-xl font-bold text-slate-900">{t('Your Cart ({count})', { count: cartCount })}</h2>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-700"
                aria-label={t('Close')}
              >
                ×
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {cart.length === 0 ? (
                <p className="text-sm text-slate-500">{t('Your cart is empty.')}</p>
              ) : (
                cart.map((item, idx) => (
                  <div
                    key={`${item.id}-${item.color}-${item.size}-${idx}`}
                    className="flex gap-3 p-3 rounded-xl border border-slate-200"
                  >
                    <img
                      src={item.image}
                      alt={translateCatalogValue(selectedLanguage, item.name)}
                      className="w-20 h-20 rounded-lg object-cover"
                    />
                    <div className="flex-1">
                      <p className="font-bold text-sm text-slate-900">{translateCatalogValue(selectedLanguage, item.name)}</p>
                      <p className="text-xs text-slate-500">
                        {t('{color} • Size {size}', {
                          color: translateCatalogValue(selectedLanguage, item.color),
                          size: item.size,
                        })}
                      </p>
                      <p className="font-semibold text-sm mt-1">₹{item.price}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => updateCartQty(idx, -1)}
                          className="w-7 h-7 rounded-lg bg-slate-100"
                        >
                          -
                        </button>
                        <span className="text-sm font-bold">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(idx, 1)}
                          className="w-7 h-7 rounded-lg bg-slate-100"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-slate-600">{t('Total')}</span>
                <span className="text-xl font-black text-slate-900">₹{cartTotal}</span>
              </div>
              <button
                type="button"
                onClick={() => placeOrder(cart, 'COD', true)}
                disabled={cart.length === 0}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-semibold"
              >
                {t('Place Order')}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}