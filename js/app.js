
(() => {
  // DOM
  const pages = document.querySelectorAll('.page');
  const navLinks = document.querySelectorAll('[data-route]');
  const bookingForm = document.getElementById('bookingForm');
  const formAlert = document.getElementById('formAlert');
  const confirmation = document.getElementById('confirmation');
  const confText = document.getElementById('confText');
  const bookingsTableBody = document.querySelector('#bookingsTable tbody');
  const exportBtn = document.getElementById('exportBtn');
  const clearAllBtn = document.getElementById('clearAllBtn');
  const resetBtn = document.getElementById('resetBtn');

  const LS_KEY = 'reserve_table_bookings_v1';

  // helpers
  function navigateTo(hash) {
    pages.forEach(p => p.classList.add('d-none'));
    const target = document.querySelector(hash) || document.querySelector('#home');
    target.classList.remove('d-none');
    // active link
    navLinks.forEach(a => {
      const href = a.getAttribute('href') || '#home';
      a.classList.toggle('active', href === hash);
    });
    if (hash === '#admin') renderBookings();
  }

  function nowYMD() {
    return new Date().toISOString().slice(0,10);
  }

  function loadBookings() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error(e);
      return [];
    }
  }
  function saveBookings(list) {
    localStorage.setItem(LS_KEY, JSON.stringify(list));
  }

  function generateId() {
    return 'B' + Date.now().toString(36).toUpperCase().slice(-8);
  }

  function showAlert(msg, type='danger') {
    formAlert.className = `alert alert-${type}`;
    formAlert.innerText = msg;
    formAlert.classList.remove('d-none');
    setTimeout(()=> formAlert.classList.add('d-none'), 4000);
  }

  // render bookings table
  function renderBookings() {
    const list = loadBookings();
    bookingsTableBody.innerHTML = '';
    if (!list.length) {
      bookingsTableBody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No bookings yet.</td></tr>';
      return;
    }
    list.slice().reverse().forEach(b => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${b.id}</td>
        <td>${escapeHtml(b.name)}</td>
        <td>${escapeHtml(b.email)}</td>
        <td>${escapeHtml(b.phone || '')}</td>
        <td>${escapeHtml(b.slot_date)} ${escapeHtml(b.slot_time)}</td>
        <td>${b.guests}</td>
        <td>${escapeHtml(b.status||'confirmed')}</td>
        <td>
          <button class="btn btn-sm btn-outline-danger btn-cancel" data-id="${b.id}">Cancel</button>
        </td>`;
      bookingsTableBody.appendChild(tr);
    });

    // attach cancel handlers
    document.querySelectorAll('.btn-cancel').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        if (!confirm('Cancel this booking?')) return;
        const all = loadBookings();
        const idx = all.findIndex(x => x.id === id);
        if (idx === -1) return alert('Not found');
        all[idx].status = 'cancelled';
        saveBookings(all);
        renderBookings();
      });
    });
  }

  // escape simple
  function escapeHtml(s=''){
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  // CSV export
  function exportCSV(){
    const list = loadBookings();
    if (!list.length) return alert('No bookings to export.');
    const rows = [['ID','Name','Email','Phone','Date','Time','Guests','Notes','Status','CreatedAt']];
    list.forEach(b => rows.push([b.id,b.name,b.email,b.phone,b.slot_date,b.slot_time,b.guests,b.notes,b.status,b.created_at]));
    const csv = rows.map(r => r.map(c => `"${String(c||'').replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], {type:'text/csv'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'bookings.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  // validate form inputs
  function validateForm(data){
    if (!data.name || data.name.trim().length < 2) return 'Name is required (min 2 chars).';
    if (!data.email || !/^\S+@\S+\.\S+$/.test(data.email)) return 'Valid email is required.';
    if (!data.slot_date || !data.slot_time) return 'Please choose date and time.';
    // prevent past date booking
    if (data.slot_date < nowYMD()) return 'Cannot book a past date.';
    if (Number(data.guests) <= 0) return 'Guests must be at least 1.';
    return null;
  }

  // handle submit
  bookingForm.addEventListener('submit', e => {
    e.preventDefault();
    const data = {
      id: generateId(),
      name: bookingForm.querySelector('#name').value.trim(),
      email: bookingForm.querySelector('#email').value.trim(),
      phone: bookingForm.querySelector('#phone').value.trim(),
      slot_date: bookingForm.querySelector('#date').value,
      slot_time: bookingForm.querySelector('#time').value,
      guests: parseInt(bookingForm.querySelector('#guests').value || '1', 10),
      notes: bookingForm.querySelector('#notes').value.trim(),
      created_at: new Date().toISOString(),
      status: 'confirmed'
    };
    const err = validateForm(data);
    if (err) { showAlert(err, 'danger'); return; }
    const list = loadBookings();
    // simple duplicate check: same email + exact slot
    const dup = list.find(b => b.email === data.email && b.slot_date === data.slot_date && b.slot_time === data.slot_time && b.status === 'confirmed');
    if (dup) { showAlert('You already have a confirmed booking for this slot.', 'warning'); return; }
    list.push(data);
    saveBookings(list);
    // show confirmation
    bookingForm.reset();
    confirmation.classList.remove('d-none');
    confText.innerHTML = `Hi <strong>${escapeHtml(data.name)}</strong> — your booking is confirmed for <strong>${escapeHtml(data.slot_date)}</strong> at <strong>${escapeHtml(data.slot_time)}</strong>. Booking ID: <strong>${data.id}</strong>`;
    // navigate to confirmation view
    window.location.hash = '#book';
    // re-render admin if open
    renderBookings();
  });

  // reset
  resetBtn.addEventListener('click', () => bookingForm.reset());

  // export & clear
  exportBtn && exportBtn.addEventListener('click', exportCSV);
  clearAllBtn && clearAllBtn.addEventListener('click', () => {
    if (!confirm('Clear all bookings? This cannot be undone.')) return;
    localStorage.removeItem(LS_KEY);
    renderBookings();
  });

  // route links
  navLinks.forEach(a => a.addEventListener('click', (e) => {
    const href = a.getAttribute('href') || '#home';
    navigateTo(href);
  }));

  // on load: set min date to today
  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('year').textContent = new Date().getFullYear();
    const dateInput = document.getElementById('date');
    if (dateInput) dateInput.min = nowYMD();
    // show home or hash
    const curHash = window.location.hash || '#home';
    navigateTo(curHash);
    // also respond to back/forward
    window.addEventListener('hashchange', () => navigateTo(window.location.hash || '#home'));
  });

})();
