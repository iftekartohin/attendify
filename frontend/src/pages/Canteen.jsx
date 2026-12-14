import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';
import Pagination from '../components/Pagination';
import RoleBadge from '../components/RoleBadge';

// Order status flow differs for pickup vs delivery.
// Canonical English status values (API + comparisons); translate only for display via t(next).
const nextStatus = (o) => {
  if (o?.status === 'Received') return 'Preparing';
  if (o?.status === 'Preparing') return o.fulfilment === 'delivery' ? 'Out for delivery' : 'Ready';
  if (o?.status === 'Ready') return 'Completed';
  if (o?.status === 'Out for delivery') return 'Delivered';
  return null;
};
const badge = (s) => ({
  Received: 'bg-amber-100 text-amber-800', Preparing: 'bg-blue-100 text-blue-800',
  Ready: 'bg-green-100 text-green-800', 'Out for delivery': 'bg-purple-100 text-purple-800',
  Delivered: 'bg-slate-200 text-slate-700', Completed: 'bg-slate-200 text-slate-700',
  Cancelled: 'bg-red-100 text-red-700',
}[s] || 'bg-slate-100');
const payBadge = (s) => ({
  paid: 'bg-green-100 text-green-800',
  pending_verification: 'bg-amber-100 text-amber-800',
  unpaid: 'bg-red-100 text-red-700',
}[s] || 'bg-slate-100');
const payLabel = (o, t) => {
  const method = { cash: t('💵 Cash on Delivery'), bkash: t('📱 bKash'), nagad: t('📱 Nagad') }[o.paymentMethod] || o.paymentMethod;
  const status = { paid: t('Paid ✅'), pending_verification: t('TrxID pending verification ⏳'), unpaid: t('Unpaid') }[o.paymentStatus] || o.paymentStatus;
  return `${method} · ${status}`;
};

export default function Canteen() {
  const { t } = useLanguage();
  const { user } = useAuth();
  // Management belongs ONLY to the canteen manager. Teacher and student
  // are both customers here: menu, cart, own orders, TrxID, rating.
  const isManager = user?.role === 'canteen';
  const isCustomer = user?.role === 'teacher' || user?.role === 'student';
  const [items, setItems] = useState([]);
  const [menuPagination, setMenuPagination] = useState(null);
  const [menuPage, setMenuPage] = useState(1);
  const [orders, setOrders] = useState([]);
  const [ordersPagination, setOrdersPagination] = useState(null);
  const [ordersPage, setOrdersPage] = useState(1);
  const [sales, setSales] = useState(null);
  const [settings, setSettings] = useState(null);
  const [cart, setCart] = useState({});
  // Remember cart item details so items picked on another menu page
  // stay in the cart while paging through the menu.
  const [cartMeta, setCartMeta] = useState({});
  const [pickupTime, setPickupTime] = useState('');
  const [fulfilment, setFulfilment] = useState('pickup'); // pickup | delivery
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [payment, setPayment] = useState('cash'); // cash | bkash | nagad
  const [checkoutQr, setCheckoutQr] = useState(null);
  const [trxInputs, setTrxInputs] = useState({});
  const [form, setForm] = useState({});
  const [settingsForm, setSettingsForm] = useState(null);
  const [stockInputs, setStockInputs] = useState({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const load = useCallback(async (mp = menuPage, op = ordersPage) => {
    try {
      const [m, o, st] = await Promise.all([
        api.get(`/canteen/menu?page=${mp}&limit=9`),
        api.get(`/canteen/orders?page=${op}&limit=5`),
        api.get('/canteen/settings'),
      ]);
      setItems(Array.isArray(m.data?.items) ? m.data.items : []); setMenuPagination(m.data?.pagination || null);
      setOrders(Array.isArray(o.data?.orders) ? o.data.orders : []); setOrdersPagination(o.data?.pagination || null);
      setSettings(st.data?.settings || null);
      if (isManager) setSales((await api.get('/canteen/sales')).data || null);
    } catch (e) { setError(getErrorMessage(e)); }
  }, [isManager, menuPage, ordersPage]);
  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]);

  const act = async (fn, msg) => {
    setError(''); setMessage('');
    try {
      const r = await fn();
      if (r?.data?.warning) setError(r.data.warning);
      else if (msg) setMessage(msg);
      setForm({}); await load(); return r;
    } catch (e) { setError(getErrorMessage(e)); }
  };

  const cartLines = Object.keys(cart)
    .filter((id) => cart[id] > 0 && cartMeta[id])
    .map((id) => cartMeta[id]);
  const cartSubtotal = cartLines.reduce((s, i) => s + i.price * cart[i._id], 0);
  const deliveryFee = fulfilment === 'delivery' ? (settings?.deliveryFee || 0) : 0;
  const cartTotal = cartSubtotal + deliveryFee;

  // Show the bKash/Nagad payment QR at checkout (amount = cart total).
  useEffect(() => {
    if (isManager || payment === 'cash' || cartTotal <= 0) { setCheckoutQr(null); return; }
    let cancelled = false;
    api.post('/canteen/payment-qr', { paymentMethod: payment, amount: cartTotal })
      .then((r) => { if (!cancelled) setCheckoutQr(r.data); })
      .catch((e) => { if (!cancelled) { setCheckoutQr(null); setError(getErrorMessage(e)); } });
    return () => { cancelled = true; };
  }, [payment, cartTotal, isManager]);

  const placeOrder = async () => {
    const r = await act(() => api.post('/canteen/orders', {
      items: cartLines.map((i) => ({ itemId: i._id, qty: cart[i._id] })),
      pickupTime, paymentMethod: payment, fulfilment, deliveryLocation,
    }), payment === 'cash'
      ? (fulfilment === 'delivery' ? t('Order placed! Pay cash when the food is delivered.') : t('Order placed! Pay cash at the counter when you pick up.'))
      : t('Order placed! Pay with the QR below, then submit your TrxID.'));
    if (r) { setCart({}); setDeliveryLocation(''); }
  };

  const copyNumber = async (number) => {
    try { await navigator.clipboard.writeText(number); setMessage(t('Number copied: {number}', { number })); }
    catch { setMessage(t('Number: {number}', { number })); }
  };

  const paymentQrBlock = (qr, amount) => qr && (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-teal-50 ring-1 ring-teal-100 p-3">
      <img src={qr.paymentQr} alt={t('Payment QR')} className="h-36 w-36 rounded bg-white p-1" />
      <div className="space-y-1 text-sm">
        <p className="text-base font-bold">
          {qr.paymentMethod === 'bkash' ? t('bKash') : t('Nagad')}: {qr.number}
          <button type="button" className="btn-outline ml-2 px-2 py-0.5 text-xs" onClick={() => copyNumber(qr.number)}>{t('Copy number')}</button>
        </p>
        <p>{t('Account: {name} · Amount:', { name: qr.accountName })} <b>৳{amount}</b></p>
        <p className="text-slate-600">{t('Scan with your phone camera / payment app, or send money to the number above. Then submit the')} <b>{t('Transaction ID (TrxID)')}</b> {t('from the payment confirmation.')}</p>
        {qr.usingDemoNumbers && (
          <p className="font-semibold text-amber-700">{t('⚠️ Demo number — the canteen must set its real number in Payment Settings before real payments.')}</p>
        )}
        <p className="text-xs text-slate-500">{t('Manual QR payment (number + amount). This is not the official bKash/Nagad merchant gateway — the canteen verifies your TrxID.')}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="hero">
        <div className="flex flex-wrap items-center gap-2">
          <RoleBadge role={user?.role} />
          <span className="text-sm font-semibold uppercase tracking-widest text-amber-300">{t('Campus Canteen')}</span>
        </div>
        <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">
          {isManager ? t('Welcome, {name} 👋', { name: user?.name || t('Canteen Manager') }) : 'আজ কী খাবে? 🍽️'}
        </h2>
        <p className="mt-1 text-teal-100">
          {isManager
            ? `${t('Canteen Management')} · ${t('Manager ID')}: ${user?.managerId || '—'} · ${user?.email}`
            : t('Pre-order, pay Cash on Delivery or bKash/Nagad QR — no waiting in line.')}
        </p>
      </div>
      <Alert>{error}</Alert><Alert type="success">{message}</Alert>

      {isManager && sales && (
        <div className="space-y-3">
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="card"><p className="text-sm text-slate-500">{t("Today's orders")}</p><p className="text-3xl font-bold text-blue-800">{sales.totalOrders}</p></div>
            <div className="card"><p className="text-sm text-slate-500">{t("Today's revenue")}</p><p className="text-3xl font-bold text-blue-800">৳{sales.revenue}</p></div>
            <div className="card"><p className="text-sm text-slate-500">{t('Paid / Unpaid')}</p>
              <p className="text-xl font-bold"><span className="text-green-700">৳{sales.paidTotal ?? 0}</span> / <span className="text-red-600">৳{sales.unpaidTotal ?? 0}</span></p>
              {(sales.pendingTotal ?? 0) > 0 && <p className="text-sm text-amber-700">⏳ ৳{sales.pendingTotal} waiting TrxID verification</p>}</div>
            <div className="card"><p className="text-sm text-slate-500">{t('Top items today')}</p>
              <p className="font-medium">{(Array.isArray(sales.topItems) ? sales.topItems : []).slice(0, 3).map((i) => `${i.name} ×${i.qty}`).join(', ') || '—'}</p></div>
          </div>
          {sales.byPaymentMethod && (
            <div className="card text-sm">
              <b>{t('By payment method:')}</b>{' '}
              {['cash', 'bkash', 'nagad'].map((m) => (
                <span key={m} className="mr-4">
                  {{ cash: t('💵 Cash on Delivery'), bkash: t('bKash'), nagad: t('Nagad') }[m]}: {sales.byPaymentMethod[m]?.orders ?? 0} orders ·
                  ৳{sales.byPaymentMethod[m]?.total ?? 0} (paid ৳{sales.byPaymentMethod[m]?.paid ?? 0}, unpaid ৳{sales.byPaymentMethod[m]?.unpaid ?? 0})
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {isManager && settings && (
        <form className="card grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
          e.preventDefault();
          act(() => api.put('/canteen/settings', settingsForm || settings), t('Payment settings saved.'));
        }}>
          <h3 className="text-lg font-bold sm:col-span-2">{t('💳 Payment Settings (bKash / Nagad / Delivery)')}</h3>
          {settings.usingDemoNumbers && (
            <p className="rounded bg-amber-50 p-2 text-sm font-semibold text-amber-800 sm:col-span-2">
              {t("⚠️ Demo placeholder numbers are active. Set the canteen's real bKash/Nagad numbers here before accepting real payments.")}
            </p>
          )}
          <label className="text-sm">{t('bKash number')}
            <input className="input mt-1" placeholder="01XXXXXXXXX" value={(settingsForm || settings).bkashNumber || ''}
              onChange={(e) => setSettingsForm({ ...(settingsForm || settings), bkashNumber: e.target.value })} /></label>
          <label className="text-sm">{t('Nagad number')}
            <input className="input mt-1" placeholder="01XXXXXXXXX" value={(settingsForm || settings).nagadNumber || ''}
              onChange={(e) => setSettingsForm({ ...(settingsForm || settings), nagadNumber: e.target.value })} /></label>
          <label className="text-sm">{t('Account name')}
            <input className="input mt-1" placeholder={t('Campus Canteen')} value={(settingsForm || settings).accountName || ''}
              onChange={(e) => setSettingsForm({ ...(settingsForm || settings), accountName: e.target.value })} /></label>
          <label className="text-sm">{t('Delivery fee (৳, 0 = free)')}
            <input className="input mt-1" type="number" min="0" value={(settingsForm || settings).deliveryFee ?? 0}
              onChange={(e) => setSettingsForm({ ...(settingsForm || settings), deliveryFee: e.target.value })} /></label>
          <button className="btn-primary sm:col-span-2">{t('Save Payment Settings')}</button>
          <p className="text-xs text-slate-500 sm:col-span-2">
            {t('Students pay by scanning a QR with this number + amount, then submit their TrxID for you to verify. This is manual QR payment, not the official bKash/Nagad merchant gateway. Cash on Delivery is always available.')}
          </p>
        </form>
      )}

      {isManager && (
        <form className="card grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/canteen/menu', { name: form.name, price: form.price, emoji: form.emoji, category: form.category, description: form.description, stock: form.stock === '' || form.stock === undefined ? null : form.stock }), t('Menu item added.')); }}>
          <h3 className="text-lg font-bold sm:col-span-2">{t('Add menu item')}</h3>
          <input className="input" placeholder={t('Food name (e.g. Chicken Biryani)')} required value={form.name || ''} onChange={(e) => set('name', e.target.value)} />
          <input className="input" type="number" min="1" placeholder={t('Price (৳)')} required value={form.price || ''} onChange={(e) => set('price', e.target.value)} />
          <input className="input" placeholder={t('Emoji (e.g. 🍛)')} value={form.emoji || ''} onChange={(e) => set('emoji', e.target.value)} />
          <input className="input" placeholder={t('Category (Main / Snacks / Drinks)')} value={form.category || ''} onChange={(e) => set('category', e.target.value)} />
          <input className="input" type="number" min="0" placeholder={t('Stock quantity (optional — empty = unlimited)')} value={form.stock || ''} onChange={(e) => set('stock', e.target.value)} />
          <input className="input" placeholder="Description" value={form.description || ''} onChange={(e) => set('description', e.target.value)} />
          <button className="btn-primary sm:col-span-2">{t('Add Item')}</button>
        </form>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => (
          <div key={i._id} className={`card space-y-2 transition duration-200 hover:-translate-y-1 ${i.soldOut ? 'opacity-60' : ''}`}>
            <div className="flex items-start justify-between">
              <div className="menu-emoji">{i.emoji || '🍽️'}</div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-extrabold text-amber-800">৳{i.price}</span>
            </div>
            <h4 className="text-lg font-bold">{i.name}</h4>
            <p className="text-sm text-slate-600"><span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">{i.category}</span>{i.description ? ` ${i.description}` : ''}</p>
            {i.soldOut && <p className="font-semibold text-red-600">{t('Sold out')}</p>}
            {i.stock !== null && i.stock !== undefined && !i.soldOut && (
              <p className="text-sm font-semibold text-teal-700">{t('Stock left: {count}', { count: i.stock })}</p>
            )}
            {isCustomer && !i.soldOut && (
              <div className="flex items-center gap-2 pt-1">
                <button className="btn-outline px-3" onClick={() => setCart((c) => ({ ...c, [i._id]: Math.max(0, (c[i._id] || 0) - 1) }))}>−</button>
                <span className="w-8 text-center font-bold">{cart[i._id] || 0}</span>
                <button className="btn-outline px-3" disabled={i.stock !== null && i.stock !== undefined && (cart[i._id] || 0) >= i.stock}
                  onClick={() => { setCartMeta((m) => ({ ...m, [i._id]: i })); setCart((c) => ({ ...c, [i._id]: (c[i._id] || 0) + 1 })); }}>+</button>
                <span className="text-sm text-slate-500">{t('in cart')}</span>
              </div>
            )}
            {isManager && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input className="input w-32" type="number" min="0"
                  placeholder={t('Stock (empty = unlimited)')}
                  value={stockInputs[i._id] ?? (i.stock ?? '')}
                  onChange={(e) => setStockInputs((v) => ({ ...v, [i._id]: e.target.value }))} />
                <button className="btn-outline" onClick={() => act(
                  () => api.put(`/canteen/menu/${i._id}`, { stock: stockInputs[i._id] === '' || stockInputs[i._id] === undefined ? null : stockInputs[i._id] }),
                  t('Stock saved.'))}>{t('Save stock')}</button>
              </div>
            )}
            {isManager && (
              <div className="flex gap-2 pt-1">
                <button className="btn-outline" onClick={() => act(() => api.put(`/canteen/menu/${i._id}`, { soldOut: !i.soldOut }), i.soldOut ? t('Back in stock.') : t('Marked sold out.'))}>
                  {i.soldOut ? t('Mark Available') : t('Mark Sold Out')}
                </button>
                <button className="btn-danger px-3 py-2" onClick={() => act(() => api.delete(`/canteen/menu/${i._id}`), t('Item deleted.'))}>{t('Delete')}</button>
              </div>
            )}
          </div>
        ))}
        {items.length === 0 && <div className="empty-state sm:col-span-2 lg:col-span-3">{t('🍽️ Menu is empty right now.')}</div>}
      </div>
      <Pagination pagination={menuPagination} onPageChange={setMenuPage} />

      {isCustomer && cartLines.length > 0 && (
        <div className="card space-y-3">
          <h3 className="text-xl font-bold">{t('Your cart')}</h3>
          {cartLines.map((i) => <p key={i._id}>{i.emoji} {i.name} × {cart[i._id]} — ৳{i.price * cart[i._id]}</p>)}
          <p>{t('Subtotal: ৳{amount}', { amount: cartSubtotal })}</p>
          {fulfilment === 'delivery'
            ? <p>{t('Delivery charge: ৳{fee}', { fee: deliveryFee })}</p>
            : <p>{t('Pickup: free (no delivery charge)')}</p>}
          <p className="text-lg font-bold">{t('Total: ৳{total}', { total: cartTotal })}</p>

          <div>
            <p className="mb-1 font-semibold">{t('How will you get it?')}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={fulfilment === 'pickup' ? 'btn-primary' : 'btn-outline'} onClick={() => setFulfilment('pickup')}>{t('🏃 Pickup from canteen (free)')}</button>
              <button type="button" className={fulfilment === 'delivery' ? 'btn-primary' : 'btn-outline'} onClick={() => setFulfilment('delivery')}>
                {t('🛵 Delivery to classroom / hostel (+৳{fee} delivery charge)', { fee: settings?.deliveryFee ?? 20 })}
              </button>
            </div>
            {fulfilment === 'delivery' && (
              <input className="input mt-2 w-full max-w-md" placeholder={t('Deliver to: e.g. Room 402, CSE Building / Hostel B, Room 210')}
                value={deliveryLocation} onChange={(e) => setDeliveryLocation(e.target.value)} />
            )}
          </div>

          <div>
            <p className="mb-1 font-semibold">{t('Payment')}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={payment === 'cash' ? 'btn-primary' : 'btn-outline'} onClick={() => setPayment('cash')}>
                💵 Cash on Delivery{fulfilment === 'pickup' ? ' (pay at counter)' : ''}
              </button>
              <button type="button" className={payment === 'bkash' ? 'btn-primary' : 'btn-outline'} onClick={() => setPayment('bkash')}>{t('📱 bKash QR')}</button>
              <button type="button" className={payment === 'nagad' ? 'btn-primary' : 'btn-outline'} onClick={() => setPayment('nagad')}>{t('📱 Nagad QR')}</button>
            </div>
            {payment === 'cash' && (
              <p className="mt-1 text-sm text-slate-600">
                {fulfilment === 'delivery' ? t('Pay cash to the rider when your food arrives.') : t('Pay cash at the counter when you pick up your food.')}
              </p>
            )}
          </div>

          {payment !== 'cash' && paymentQrBlock(checkoutQr, cartTotal)}

          <div className="flex flex-wrap gap-2">
            <input className="input w-56" placeholder={fulfilment === 'delivery' ? t('Delivery time (e.g. 1:30 PM break)') : t('Pickup time (e.g. 1:30 PM break)')} value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} />
            <button className="btn-primary" onClick={placeOrder}>{t('Place Order (Pre-order)')}</button>
          </div>
          <p className="text-sm text-slate-500">{t('Pre-order during class and skip the line at break time.')}</p>
        </div>
      )}

      <div className="card space-y-3">
        <h3 className="text-xl font-bold">{isManager ? t('All orders') : t('My orders')}</h3>
        {orders.length === 0 && <div className="empty-state">{t('🧾 No orders yet. Add food to the cart and order!')}</div>}
        {orders.map((o) => {
          const next = nextStatus(o);
          const unpaid = o.paymentStatus !== 'paid';
          return (
            <div key={o._id} className="space-y-2 border-b pb-3 last:border-0">
              <div className="flex flex-wrap items-center gap-4">
                <div className="min-w-56 flex-1">
                  <p className="font-medium">
                    {(Array.isArray(o.items) ? o.items : []).map((i) => `${i?.name ?? ''} ×${i?.qty ?? 0}`).join(', ')} — <b>৳{o.total}</b>
                    <span className="block text-sm text-slate-500">
                      {t('Items: ৳{amount}', { amount: o.subtotal ?? (o.total - (o.deliveryFee || 0)) })}
                      {o.fulfilment === 'delivery'
                        ? <> · {t('Delivery charge: ৳{fee}', { fee: o.deliveryFee || 0 })}</>
                        : <> · {t('Pickup: free (no delivery charge)')}</>}
                      {' '}· {t('Total: ৳{total}', { total: o.total })}
                    </span>
                  </p>
                  <p className="text-sm text-slate-500">
                    {isManager && o.studentId?.name ? `${o.studentId.name} · ` : ''}
                    {o.createdAt ? new Date(o.createdAt).toLocaleString() : ''} · code <b>{o.pickupCode}</b>
                    {o.fulfilment === 'delivery'
                      ? <> · {t('🛵 Delivery to')} <b>{o.deliveryLocation}</b></>
                      : <> · {t('🏃 Pickup')}{o.pickupTime ? ` ${o.pickupTime}` : ''}</>}
                    {o.fulfilment === 'delivery' && o.pickupTime && <> · {o.pickupTime}</>}
                  </p>
                  <span className={`mt-1 inline-block rounded-full px-3 py-0.5 text-sm font-semibold ${badge(o.status)}`}>{t(o.status)}</span>
                  <span className={`ml-2 mt-1 inline-block rounded-full px-3 py-0.5 text-sm font-semibold ${payBadge(o.paymentStatus)}`}>{payLabel(o, t)}</span>
                  {o.transactionId && <span className="ml-2 text-sm text-slate-600">TrxID: <b>{o.transactionId}</b></span>}
                  {o.rating && <span className="ml-2 text-amber-500">{'★'.repeat(o.rating)}</span>}
                  {o.paymentNote && o.paymentStatus === 'unpaid' && (
                    <p className="mt-1 text-sm font-medium text-red-600">{o.paymentNote}</p>
                  )}
                </div>
                {!isManager && o.pickupQr && !['Completed', 'Delivered'].includes(o.status) && (
                  <div className="text-center">
                    <img src={o.pickupQr} alt={t('Pickup QR')} className="h-24 w-24" />
                    <p className="text-xs text-slate-500">{o.fulfilment === 'delivery' ? t('Show to rider') : t('Show at canteen')}</p>
                  </div>
                )}
                {isManager && (
                  <div className="flex flex-wrap gap-2">
                    {o.paymentStatus === 'pending_verification' && (
                      <>
                        <button className="btn-primary" onClick={() => act(() => api.patch(`/canteen/orders/${o._id}/payment`, { action: 'verify' }), t('Payment verified — marked paid.'))}>{t('✅ Verify TrxID')}</button>
                        <button className="btn-danger px-3 py-2" onClick={() => act(() => api.patch(`/canteen/orders/${o._id}/payment`, { action: 'reject' }), t('Payment rejected.'))}>{t('Reject')}</button>
                      </>
                    )}
                    {o.paymentStatus === 'unpaid' && (
                      <button className="btn-outline" onClick={() => act(() => api.patch(`/canteen/orders/${o._id}/payment`, { action: 'mark_paid' }), t('Cash collected — marked paid.'))}>
                        {t('💵 Cash received — Mark Paid')}
                      </button>
                    )}
                    {next && (
                      <button className="btn-primary" onClick={() => {
                        if (['Completed', 'Delivered'].includes(next) && unpaid &&
                          !window.confirm(t('⚠️ This order is still UNPAID. Complete it anyway?'))) return;
                        act(() => api.patch(`/canteen/orders/${o._id}`, { status: next }), t('Order marked {status}.', { status: t(next) }));
                      }}>
                        {t('Mark {status}', { status: t(next) })}{['Completed', 'Delivered'].includes(next) && unpaid ? ` ${t('(unpaid!)')}` : ''}
                      </button>
                    )}
                  </div>
                )}
                {!isManager && ['Completed', 'Delivered'].includes(o.status) && !o.rating && (
                  <div className="flex items-center gap-1">
                    <span className="text-sm">{t('Rate:')}</span>
                    {[1, 2, 3, 4, 5].map((r) => (
                      <button key={r} className="text-xl text-amber-500" onClick={() => act(() => api.post(`/canteen/orders/${o._id}/rate`, { rating: r }), t('Thanks for rating!'))}>★</button>
                    ))}
                  </div>
                )}
              </div>

              {!isManager && o.paymentMethod !== 'cash' && o.paymentStatus !== 'paid' && (
                <div className="space-y-2">
                  {o.paymentQr && paymentQrBlock({
                    paymentQr: o.paymentQr, paymentMethod: o.paymentMethod, number: o.paymentNumber,
                    accountName: o.paymentAccountName, usingDemoNumbers: o.usingDemoNumbers,
                  }, o.total)}
                  {o.paymentStatus === 'pending_verification' ? (
                    <p className="text-sm font-medium text-amber-700">{t('⏳ TrxID submitted — waiting for the canteen to verify.')}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <input className="input w-64" placeholder={t('Transaction ID (TrxID) e.g. 9HX7K2LMNP')}
                        value={trxInputs[o._id] || ''} onChange={(e) => setTrxInputs((t) => ({ ...t, [o._id]: e.target.value }))} />
                      <button className="btn-primary" onClick={() => act(
                        () => api.post(`/canteen/orders/${o._id}/payment`, { transactionId: trxInputs[o._id] }),
                        t('TrxID submitted. The canteen will verify it.'))}>
                        {t('Submit TrxID')}
                      </button>
                    </div>
                  )}
                </div>
              )}
              {!isManager && o.paymentMethod === 'cash' && o.paymentStatus === 'unpaid' && (
                <p className="text-sm text-slate-600">
                  💵 {o.fulfilment === 'delivery' ? 'Cash on Delivery — pay ৳' + o.total + ' to the rider when your food arrives.' : 'Pay ৳' + o.total + ' cash at the counter when you pick up.'}
                </p>
              )}
            </div>
          );
        })}
        <Pagination pagination={ordersPagination} onPageChange={setOrdersPage} />
      </div>
    </div>
  );
}
