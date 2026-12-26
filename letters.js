// Letter editor, overview, responses, special dates and settings screens (loaded before the main script; registers screens in window.DVX)
(() => {
const ST = { draft: 'Bản nháp', approved: 'Đã duyệt', scheduled: 'Đã lên lịch', sending: 'Đang gửi', sent: 'Đã gửi', failed: 'Lỗi', archived: 'Lưu trữ', held: 'Giữ lại' };
const KD = { quote: 'Trích dẫn', letter: 'Thư tuần', special: 'Dịp đặc biệt' };
const LG = { vi: 'Tiếng Việt', en: 'English', zh: '中文', fr: 'Français', ja: '日本語' };
const IT = { none: 'Không tương tác', multiple_choice: 'Chọn đáp án', open_text: 'Viết tự do', destination: 'Chọn điểm đến', music: 'Gợi ý nhạc', activity: 'Hoạt động chung', date: 'Chọn ngày', poll: 'Bình chọn' };
const SK = { birthday: 'Sinh nhật', holiday: 'Ngày lễ', anniversary: 'Kỷ niệm', other: 'Khác' };
const CHK = { health: 'Không nhắc sức khỏe', grim: 'Không chia tay / đếm ngược', pressure: 'Không hối thúc', length_ok: 'Độ dài phù hợp', accents_ok: 'Có đủ dấu tiếng Việt', language_ok: 'Đúng ngôn ngữ đã chọn' };
const BAD = /ung thư|bệnh|điều trị|tạm biệt|lần cuối|đếm ngược|cancer|chemo|goodbye|farewell|last chance/i;
const stl = document.createElement('style'); /* component styles live in index.html */
const fmt = d => d ? new Date(d).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }) : '';
const mk = (o, v) => { const s = el('select', {}, Object.entries(o).map(([k, n]) => el('option', { value: k }, n))); s.value = v; return s };
const lab = (t, i) => el('label', {}, t, i);
const bd = (t, c) => el('span', { class: 'tag', style: c ? 'color:var(--' + c + ');border-color:var(--' + c + ')' : '' }, t);
async function fnErr(error, data) { if (data && data.error) return data.error; try { return (await error.context.json()).error || error.message } catch (e) { return error.message } }
async function generate(kind, language, special, count, hint) {
  const { data, error } = await sb.functions.invoke('generate-letter', { body: { kind, language, special_date_id: special || undefined, count, hint: hint || undefined } });
  if (error || (data && data.error)) throw new Error(await fnErr(error, data));
  const out = data.letters || (data.letter ? [data.letter] : []); out.info = data; return out;
}
const qmsg = ls => { const k = ls.info && ls.info.skipped; return 'Đã thêm ' + ls.length + (k ? ' câu (bỏ ' + (k.unverified + k.blocked + k.duplicate) + ' câu: chưa xác thực nguồn ' + k.unverified + ', nhạy cảm ' + k.blocked + ', trùng ' + k.duplicate + ').' : ' bản.') };

async function overView(root) {
  root.replaceChildren();
  const [all, buf, inter, notes, setg, sd] = await Promise.all([
    sb.from('letters').select('id,kind,status,auto_send,title,scheduled_at,sent_at,first_opened_at'), sb.from('v_letter_buffer').select('*').maybeSingle(), sb.from('v_interactive_30d').select('*').maybeSingle(),
    sb.from('admin_notifications').select('*').is('read_at', null).order('created_at', { ascending: false }), sb.from('settings').select('paused').eq('id', 1).single(), sb.from('special_dates').select('*')]);
  const L = all.data || [], b = buf.data || { approved_ahead: 0, target_weeks: 4 }, i = inter.data || { sent_letters: 0, interactive_letters: 0 };
  const rc = L.filter(l => l.status === 'sent').sort((a, c) => a.sent_at < c.sent_at ? 1 : -1).slice(0, 4);
  const up = L.filter(l => l.status === 'scheduled').sort((a, c) => a.scheduled_at > c.scheduled_at ? 1 : -1).slice(0, 6);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const nx = (sd.data || []).map(s => { const d = new Date(s.event_date + 'T00:00:00'); if (s.recurring_yearly) { d.setFullYear(today.getFullYear()); if (d < today) d.setFullYear(today.getFullYear() + 1) } return { s, d } }).filter(x => x.d >= today).sort((a, c) => a.d - c.d)[0];
  const stat = (n, t, to) => { const open = () => { if (to.seg) window._seg = to.seg; if (to.hub) window._hub = to.hub; go(to.view) };
    return el('div', { class: 'card tile', role: 'link', tabindex: '0', onclick: open, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() } } }, el('b', { class: 'num' }, n), el('div', { class: 'mute' }, t + ' →')) };
  const pause = el('input', { type: 'checkbox' }); pause.checked = !!(setg.data && setg.data.paused);
  const ps = el('b', {}, pause.checked ? 'ĐANG TẠM DỪNG' : 'Đang gửi theo lịch');
  pause.addEventListener('change', async () => { const { error } = await sb.from('settings').update({ paused: pause.checked }).eq('id', 1); if (error) { alert(error.message); pause.checked = !pause.checked } ps.textContent = pause.checked ? 'ĐANG TẠM DỪNG' : 'Đang gửi theo lịch' });
  root.append(
    el('div', { class: 'card row sp' }, el('div', {}, el('b', {}, 'Tạm dừng mọi lịch gửi'), el('div', { class: 'mute' }, 'Khi bật, không thư nào được gửi.')), el('label', { class: 'row' }, pause, ps)),
    el('div', { class: 'card row sp' }, el('div', {}, el('b', {}, 'Bản nháp tự tạo mỗi tuần'), el('div', { class: 'mute', id: 'wkmsg' }, 'Hệ thống tự tạo 3 bản thư tuần và, theo kỳ, 3 bản thư dịp đặc biệt để anh chọn. Bấm để chạy thử ngay.')), el('button', { class: 'btn', onclick: async e => { const m = document.getElementById('wkmsg'); e.target.disabled = true; m.textContent = 'Đang tạo, có thể mất 1–2 phút…'; const out = []; try { for (const k of ['letter', 'special']) { const { data, error } = await sb.functions.invoke('generate-letter', { body: { kind: k, refill: true } }); if (error || (data && data.error)) throw new Error(await fnErr(error, data)); out.push((k === 'letter' ? 'Thư tuần: ' : 'Dịp đặc biệt: ') + (data.skipped ? 'bỏ qua (' + data.reason + ')' : 'đã tạo ' + data.letters.length + ' bản')) } m.textContent = out.join(' · ') } catch (er) { m.textContent = (out.join(' · ') + ' ' + er.message).trim() } e.target.disabled = false } }, 'Tạo bản nháp tuần này')),
    el('div', { class: 'card' }, el('div', { class: 'row sp' }, el('b', {}, 'Lịch gửi sắp tới'), el('button', { class: 'btn', onclick: async e => { e.target.disabled = true; try { const { data, error } = await sb.functions.invoke('send-due', { body: { action: 'plan' } }); if (error || (data && data.error)) throw new Error(await fnErr(error, data)); overView(root) } catch (er) { alert(er.message); e.target.disabled = false } } }, 'Lên lịch tuần này')),
      ...(up.length ? up.map(l => el('div', { class: 'mute' }, fmt(l.scheduled_at) + ' · ' + KD[l.kind] + ' · ' + l.title)) : [el('div', { class: 'mute' }, 'Chưa có thư nào được lên lịch. Hệ thống tự lên lịch mỗi 30 phút, hoặc bấm nút bên phải.')])),
    el('div', { class: 'card' }, el('b', {}, 'Thư đã gửi gần đây'), ...(rc.length ? rc.map(l => el('div', { class: 'mute' }, fmt(l.sent_at) + ' · ' + KD[l.kind] + ' · ' + l.title + ' — ' + (l.first_opened_at ? 'Việt đã mở ' + fmt(l.first_opened_at) : 'chưa mở'))) : [el('div', { class: 'mute' }, 'Chưa có thư nào được gửi.')])),
    el('div', { class: 'grid' },
      stat(L.filter(l => l.status === 'draft' && !l.auto_send).length, 'bản nháp chờ duyệt', { view: 'letters', seg: 'review' }), stat(L.filter(l => l.status === 'held').length, 'thư bị giữ lại', { view: 'letters', seg: 'held' }), stat(L.filter(l => l.kind === 'quote' && l.status === 'draft' && l.auto_send).length, 'trích dẫn soạn sẵn', { view: 'letters', seg: 'quotes' }),
      stat(b.approved_ahead + '/' + b.target_weeks, 'thư tuần đã duyệt sẵn / mục tiêu (tuần)', { view: 'letters', seg: 'queue' }), stat(L.filter(l => l.status === 'sent').length, 'thư đã gửi', { view: 'letters', seg: 'sent' }),
      stat(i.sent_letters ? Math.round(100 * i.interactive_letters / i.sent_letters) + '%' : '—', 'thư tương tác (30 ngày)', { view: 'letters', seg: 'sent' }),
      stat(nx ? nx.s.name + ' · ' + nx.d.toLocaleDateString('vi-VN') : '—', 'dịp đặc biệt sắp tới', { view: 'hub', hub: 'sd' })),
    el('h3', {}, 'Thông báo'));
  const nb = el('div'); root.append(nb);
  (notes.data || []).forEach(n => nb.append(el('div', { class: 'card row sp' }, el('div', {}, n.message, el('div', { class: 'mute' }, fmt(n.created_at))),
    el('div', { class: 'row' }, n.letter_id ? el('button', { class: 'btn', onclick: () => { window._open = n.letter_id; go('letters') } }, 'Mở thư') : '', el('button', { class: 'btn', onclick: async () => { await sb.from('admin_notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id); overView(root) } }, 'Đã đọc')))));
  if (!(notes.data || []).length) nb.append(el('p', { class: 'mute' }, 'Không có thông báo mới.'));
}

async function lettersView(root) {
  root.replaceChildren();
  const msg = el('p', { class: 'msg' }), tabs = el('div', { class: 'row seg' }), tools = el('div', { class: 'row' }), box = el('div'), more = el('div'), stockBar = el('div', { class: 'card row sp' });
  const SEG = { quotes: ['1. Trích dẫn sẵn', l => l.kind === 'quote' && l.status === 'draft' && l.auto_send], held: ['2. Bị giữ / lỗi', l => ['held', 'failed'].includes(l.status)], review: ['3. Cần duyệt', l => l.status === 'draft' && !l.auto_send], queue: ['4. Đã duyệt / lịch', l => ['approved', 'scheduled', 'sending'].includes(l.status)], sent: ['5. Đã gửi', l => l.status === 'sent'], archived: ['6. Lưu trữ', l => l.status === 'archived'] };
  let seg = window._seg || 'review', q = '', kf = '', limit = 30, all = [], target = 8; const sel = new Set(); if (!SEG[seg]) seg = 'review'; window._seg = null;
  const kind = mk(KD, 'letter'), lang = mk(LG, 'vi'), sd = mk({ '': '(không chọn)' }, '');
  const { data: sds } = await sb.from('special_dates').select('id,name,event_date'); (sds || []).forEach(s => sd.append(el('option', { value: s.id }, s.name + ' · ' + s.event_date)));
  const hint = el('textarea', { rows: 2, placeholder: 'Ví dụ: Sinh nhật 30 tuổi, anh muốn nói về việc tự hào vì em kiên trì. Với trích dẫn: nhập chủ đề, ví dụ kiên trì' });
  const manual = el('button', { class: 'btn', onclick: async e => {
    if (kind.value === 'quote') { msg.className = 'msg'; msg.textContent = 'Với trích dẫn, dùng khung "Nhập trích dẫn của anh" bên dưới.'; return }
    e.target.disabled = true; msg.className = 'msg'; msg.textContent = '';
    const { data, error } = await sb.from('letters').insert({ title: 'Thư mới', subject: 'Thư mới', content: '', language: lang.value, author_type: 'human', kind: kind.value, status: 'draft', auto_send: false, interaction_type: 'open_text', special_date_id: sd.value || null }).select('id').single();
    e.target.disabled = false;
    if (error) { msg.textContent = error.message; return }
    edit(root, data.id) } }, 'Tự soạn thư (không dùng AI)');
  const nOf = () => kind.value === 'quote' ? 5 : 3;
  const gen = el('button', { class: 'btn pri' }, ''), lbl = () => { gen.textContent = 'Nhờ AI viết ' + nOf() + ' bản' }; lbl(); kind.addEventListener('change', lbl);
  gen.addEventListener('click', async () => {
    gen.disabled = true; msg.className = 'msg'; msg.textContent = kind.value === 'quote' ? 'Đang tìm câu nói có nguồn trên Internet, mất khoảng 20–60 giây…' : 'Đang nhờ AI viết ' + nOf() + ' bản, mất khoảng 15–40 giây…';
    try { const ls = await generate(kind.value, lang.value, sd.value, nOf(), hint.value.trim()); if (ls.length > 1 && kind.value !== 'quote') batchView(root, ls.map(l => l.id)); else { msg.className = 'msg ok'; msg.textContent = qmsg(ls); seg = kind.value === 'quote' ? 'quotes' : 'review'; await load(); gen.disabled = false } } catch (e) { msg.textContent = e.message; gen.disabled = false } });
  const bulk = async what => { const ids = [...sel]; if (!ids.length) return; if (what === 'delete' && !confirm('Xóa ' + ids.length + ' thư? Không thể hoàn tác.')) return;
    const r = what === 'delete' ? await sb.from('letters').delete().in('id', ids) : await sb.from('letters').update({ status: 'archived' }).in('id', ids); if (r.error) msg.textContent = r.error.message; sel.clear(); await load() };
  const search = el('input', { type: 'text', placeholder: 'Tìm trong tiêu đề và nội dung…' }); search.addEventListener('input', () => { q = search.value; limit = 30; draw() });
  const kfs = mk({ '': 'Mọi loại', ...KD }, ''); kfs.addEventListener('change', () => { kf = kfs.value; limit = 30; draw() });
  const refill = el('button', { class: 'btn', onclick: async e => { e.target.disabled = true; msg.className = 'msg'; msg.textContent = 'Đang tìm câu nói có nguồn trên Internet…'; try { const ls = await generate('quote', lang.value, null, 5, ''); msg.className = 'msg ok'; msg.textContent = qmsg(ls); seg = 'quotes'; await load() } catch (er) { msg.textContent = er.message } e.target.disabled = false } }, 'Nhờ AI tìm thêm (tốn hạn mức tìm kiếm)');
  function draw() {
    const f = SEG[seg][1], qq = q.trim().toLowerCase();
    const rows = all.filter(f).filter(l => (!kf || l.kind === kf) && (!qq || (l.title + ' ' + l.content).toLowerCase().includes(qq)));
    tabs.replaceChildren(...Object.entries(SEG).map(([k, [n, fn]]) => el('button', { class: 'btn', 'aria-pressed': String(k === seg), onclick: () => { seg = k; limit = 30; sel.clear(); draw() } }, n + ' (' + all.filter(fn).length + ')')));
    const ready = all.filter(SEG.quotes[1]).length; stockBar.replaceChildren(el('div', {}, el('b', {}, 'Trích dẫn trong kho: ' + ready), el('div', { class: ready < 4 ? 'msg' : 'mute' }, ready < 4 ? 'Kho sắp hết, hãy nhập thêm trích dẫn (mỗi tuần dùng 1 câu).' : 'Đủ cho khoảng ' + ready + ' tuần. Anh nhập thêm ở khung "Nhập trích dẫn của anh" bên dưới.')), refill);
    const items = [], seen = new Set();
    for (const l of rows) { if (seg === 'review' && l.batch_id) { if (seen.has(l.batch_id)) continue; seen.add(l.batch_id); const g = rows.filter(x => x.batch_id === l.batch_id); if (g.length > 1) { items.push({ g }); continue } } items.push({ l }) }
    const single = items.filter(x => x.l).map(x => x.l.id), ck = el('input', { type: 'checkbox' }); ck.checked = single.length > 0 && single.every(id => sel.has(id));
    ck.addEventListener('change', () => { single.forEach(id => ck.checked ? sel.add(id) : sel.delete(id)); draw() });
    tools.replaceChildren(el('label', { class: 'row mute' }, ck, 'Chọn tất cả'), sel.size ? el('div', { class: 'row' }, el('b', {}, sel.size + ' đã chọn'), el('button', { class: 'btn bad', onclick: () => bulk('delete') }, 'Xóa'), el('button', { class: 'btn', onclick: () => bulk('archive') }, 'Lưu trữ'), el('button', { class: 'btn', onclick: () => { sel.clear(); draw() } }, 'Bỏ chọn')) : '');
    box.replaceChildren(...items.slice(0, limit).map(it => {
      if (it.g) return el('div', { class: 'lrow', onclick: () => batchView(root, it.g.map(x => x.id)) }, el('span', {}), bd(it.g.length + ' bản'), el('div', { class: 'lt' }, el('b', {}, 'Chọn một trong ' + it.g.length + ' bản: ' + it.g.map(x => x.title).join(' · ')), el('span', {}, fmt(it.g[0].created_at))), bd('Chọn bản', 'gold'));
      const l = it.l, cb = el('input', { type: 'checkbox' }); cb.checked = sel.has(l.id); cb.addEventListener('change', () => { cb.checked ? sel.add(l.id) : sel.delete(l.id); draw() });
      return el('div', { class: 'lrow', onclick: e => { if (e.target.type !== 'checkbox') edit(root, l.id) } }, cb, el('span', {}, bd(KD[l.kind]), l.author_type === 'human' && l.kind !== 'quote' ? bd('tự viết') : ''), el('div', { class: 'lt' }, el('b', {}, l.kind === 'quote' ? '“' + l.content.slice(0, 100) + '”' : l.title), el('span', {}, l.hold_reason || (l.kind === 'quote' ? '— ' + (l.quote_author || '') : l.content.replace(/\s+/g, ' ').slice(0, 120)))), el('span', { class: 'mute' }, l.status === 'sent' ? (l.first_opened_at ? 'Đã mở ' + fmt(l.first_opened_at) : 'Chưa mở') : (l.scheduled_at ? fmt(l.scheduled_at) : fmt(l.created_at))));
    }));
    if (!items.length) box.append(el('p', { class: 'mute' }, 'Không có thư nào trong mục này.'));
    more.replaceChildren(items.length > limit ? el('button', { class: 'btn', onclick: () => { limit += 30; draw() } }, 'Xem thêm (' + (items.length - limit) + ')') : '');
  }
  async function load() {
    const [a, st] = await Promise.all([sb.from('letters').select('id,title,content,kind,status,auto_send,batch_id,scheduled_at,created_at,hold_reason,quote_author,author_type,first_opened_at').order('created_at', { ascending: false }), sb.from('settings').select('quote_stock_target').eq('id', 1).single()]);
    if (a.error) { msg.textContent = a.error.message; return } all = a.data || []; target = (st.data && st.data.quote_stock_target) || 8; draw();
  }
  const TH = ['tình yêu', 'kiên trì', 'thành công', 'hy vọng', 'can đảm', 'niềm vui', 'sáng tạo', 'trưởng thành', 'lòng biết ơn', 'phiêu lưu', 'tình bạn', 'tự tin'];
  const qrows = [], qgrid = el('div');
  const addQ = n => { for (let k = 0; k < n; k++) { const r = { qt: el('textarea', { rows: 2, placeholder: 'Câu nói' }), au: el('input', { type: 'text', placeholder: 'Tác giả' }), th: mk({ '': 'Chọn chủ đề…', ...Object.fromEntries(TH.map(x => [x, x])) }, ''), src: el('input', { type: 'text', placeholder: 'Link nguồn (không bắt buộc)' }) }; qrows.push(r); qgrid.append(el('div', { class: 'qrow' }, r.qt, r.au, r.th, r.src)) } };
  addQ(5);
  const impBtn = el('button', { class: 'btn pri', onclick: async e => {
    const rows = [], bad = [];
    qrows.forEach(r => { const qt = r.qt.value.trim(), au = r.au.value.trim(); if (!qt && !au) return; if (!qt || !au || BAD.test(qt)) { bad.push(qt || au); return }
      rows.push({ title: au + ' — ' + (r.th.value || 'truyền cảm hứng'), subject: 'Một câu nói cho hôm nay', content: qt, language: lang.value, author_type: 'human', kind: 'quote', auto_send: true, status: 'draft', quote_author: au, quote_source: r.src.value.trim() || 'Do anh nhập', quote_verified: true, quote_theme: r.th.value || null, safety_checks: { health: false, grim: false, pressure: false, length_ok: true } }) });
    if (!rows.length) { msg.className = 'msg'; msg.textContent = bad.length ? 'Mỗi dòng cần có cả câu nói và tác giả (và không chứa nội dung nhạy cảm).' : 'Chưa điền câu nào.'; return }
    e.target.disabled = true; msg.className = 'msg'; msg.textContent = 'Đang nhập…';
    const { error } = await sb.from('letters').insert(rows); if (error) { msg.textContent = error.message; e.target.disabled = false; return }
    qrows.forEach(r => { r.qt.value = ''; r.au.value = ''; r.th.value = ''; r.src.value = '' });
    msg.className = 'msg ok'; msg.textContent = 'Đã nhập ' + rows.length + ' câu' + (bad.length ? ' (bỏ ' + bad.length + ' dòng thiếu thông tin hoặc nhạy cảm)' : '') + '. Đang dịch…'; seg = 'quotes'; await load();
    try { const { data, error: er } = await sb.functions.invoke('generate-letter', { body: { kind: 'quote', mode: 'translate', language: lang.value } }); msg.textContent = (er || (data && data.error)) ? 'Đã nhập. Chưa dịch được: ' + await fnErr(er, data) : 'Đã nhập và dịch ' + (data.translated || 0) + ' câu.'; await load() } catch (x) { msg.textContent = 'Đã nhập. Chưa dịch được: ' + x.message } e.target.disabled = false } }, 'Nhập vào kho trích dẫn');
  const moreQ = el('button', { class: 'btn', onclick: () => addQ(5) }, '+ 5 ô nữa');
  root.append(el('div', { class: 'card' }, el('b', {}, 'Tạo thư mới bằng AI'), el('div', { class: 'f' }, lab('Loại', kind), lab('Ngôn ngữ', lang), lab('Dịp đặc biệt (nếu có)', sd), lab('Ý chính anh muốn (tùy chọn)', hint)), el('div', { class: 'row' }, gen, manual), el('div', { class: 'mute' }, 'Thư tuần và thư dịp đặc biệt ra 3 bản khác nhau để chọn, hoặc anh bấm "Tự soạn thư" để tự viết từ đầu (chọn loại, ngôn ngữ và ngày đặc biệt ở trên). Trích dẫn nên do anh nhập vào kho (khung bên dưới). Chọn loại Trích dẫn ở đây chỉ nhờ AI tìm thêm khi còn hạn mức tìm kiếm.')), el('details', { class: 'card' }, el('summary', {}, 'Nhập trích dẫn của anh (từ sách, Wikiquote, ghi chú nghiên cứu…)'), el('p', { class: 'mute' }, 'Điền câu nói, tác giả và chọn chủ đề (link nguồn không bắt buộc nhưng nên có). Các câu nhập vào được coi là đã kiểm chứng và tự gửi theo lịch. Hệ thống tự dịch sang tiếng Việt.'), qgrid, el('div', { class: 'row' }, moreQ, impBtn)), msg, stockBar, tabs, el('div', { class: 'row' }, lab('Tìm', search), lab('Loại', kfs)), tools, box, more);
  await load();
  if (window._open) { const id = window._open; window._open = null; edit(root, id) }
}

async function batchView(root, ids) {
  root.replaceChildren(el('p', { class: 'mute' }, 'Đang tải…'));
  const { data, error } = await sb.from('letters').select('*').in('id', ids).order('created_at'); if (error) { root.replaceChildren(el('p', { class: 'msg' }, error.message)); return }
  let rows = data || [];
  const draw = () => {
    if (rows.length <= 1) { rows.length ? edit(root, rows[0].id) : lettersView(root); return }
    root.replaceChildren(el('div', { class: 'row sp' }, el('button', { class: 'btn', onclick: () => lettersView(root) }, '← Danh sách'), el('b', {}, 'Chọn một trong ' + rows.length + ' bản')),
      el('div', { class: 'bg' }, ...rows.map(l => el('div', { class: 'card' }, el('div', {}, bd(l.chapter || 'không chương'), l.status === 'held' ? bd('bị giữ', 'bad') : ''), el('h3', {}, l.title), ...l.content.split(/\n+/).filter(Boolean).map(p => el('p', {}, p)),
        l.interaction_type !== 'none' ? el('div', { class: 'mute' }, 'Tương tác: ' + IT[l.interaction_type] + ' — ' + (l.interaction_question || '')) : '',
        el('div', { class: 'row' }, el('button', { class: 'btn pri', onclick: async () => { const others = rows.filter(x => x.id !== l.id).map(x => x.id); if (!confirm('Giữ bản này và xóa ' + others.length + ' bản còn lại?')) return; const r = await sb.from('letters').delete().in('id', others); if (r.error) { alert(r.error.message); return } await sb.from('letters').update({ batch_id: null }).eq('id', l.id); edit(root, l.id) } }, 'Chọn bản này'),
          el('button', { class: 'btn', onclick: () => edit(root, l.id) }, 'Mở để sửa'),
          el('button', { class: 'btn bad', onclick: async () => { const r = await sb.from('letters').delete().eq('id', l.id); if (r.error) { alert(r.error.message); return } rows = rows.filter(x => x.id !== l.id); draw() } }, 'Xóa'))))),
      el('div', { class: 'row', style: 'margin-top:12px' }, el('button', { class: 'btn bad', onclick: async () => { if (!confirm('Xóa cả ' + rows.length + ' bản?')) return; await sb.from('letters').delete().in('id', rows.map(x => x.id)); lettersView(root) } }, 'Xóa cả nhóm')));
  };
  draw();
}

async function ctxUsed(id) {
  const { data } = await sb.from('letter_context_used').select('*').eq('letter_id', id), g = {}; (data || []).forEach(u => (g[u.source_type] = g[u.source_type] || []).push(u.source_id));
  const T = { context: ['context_entries', 'title', 'Ngữ cảnh'], scenario: ['scenarios', 'name', 'Kịch bản'], story_event: ['story_events', 'title', 'Sự kiện'], response: ['responses', 'response_text', 'Phản hồi của Việt'], media: ['media', 'title', 'Media'] }, out = [];
  for (const k in g) { const [tb, col, nm] = T[k]; const { data: rows } = await sb.from(tb).select('*').in('id', g[k]); (rows || []).forEach(r => out.push(nm + ': ' + String(r[col] || r.selected_option || '').slice(0, 70))) }
  return out;
}

async function edit(root, id) {
  root.replaceChildren(el('p', { class: 'mute' }, 'Đang tải…'));
  const { data: L, error } = await sb.from('letters').select('*').eq('id', id).single(); if (error) { root.replaceChildren(el('p', { class: 'msg' }, error.message)); return }
  const [used, lm, am, songs] = await Promise.all([ctxUsed(id), sb.from('letter_media').select('media_id').eq('letter_id', id), sb.from('media').select('id,title,media_type,approved_for_ai').order('created_at', { ascending: false }), sb.from('songs').select('*').order('added_at', { ascending: false })]);
  const lock = ['sending', 'sent'].includes(L.status), msg = el('p', { class: 'msg' });
  const t = el('input', { type: 'text' }), s = el('input', { type: 'text' }), c = el('textarea', { rows: 12 }), ch = mk({ '': '(không)', little_things: 'Little Things', places_to_go: 'Places to Go', your_world_my_world: 'Your World, My World', adventures_together: 'Adventures Together', always_becoming: 'Always Becoming' }, L.chapter || ''),
    tr = el('textarea', { rows: 2 }), lg = mk(LG, L.language), it = mk(IT, L.interaction_type), iq = el('input', { type: 'text' }), io = el('textarea', { rows: 4 }), sc = el('input', { type: 'datetime-local' }), ms = mk({ '': '(không gắn media)', ...Object.fromEntries((am.data || []).map(m => [m.id, (m.media_type === 'photo' ? 'Ảnh: ' : 'YouTube: ') + m.title + (m.approved_for_ai ? '' : ' (chưa duyệt cho AI)')])) }, (lm.data && lm.data[0] && lm.data[0].media_id) || ''), songSel = mk({ '': '(không nhạc)', ...Object.fromEntries((songs.data || []).map(s => [s.id, s.title + ' — ' + s.url])) }, L.song_id || '');
  tr.value = L.quote_translation || ''; t.value = L.title; s.value = L.subject; c.value = L.content; iq.value = L.interaction_question || ''; io.value = (L.interaction_options || []).join('\n');
  if (L.scheduled_at) sc.value = new Date(new Date(L.scheduled_at).getTime() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  [t, s, c, tr, ch, lg, it, iq, io, sc, ms, songSel].forEach(x => x.disabled = lock);
  const pv = el('div', { class: 'card pv' }), draw = () => { pv.replaceChildren(el('small', { class: 'mute' }, 'Xem trước'), ...c.value.split(/\n+/).filter(Boolean).map(p => el('p', {}, p)), it.value !== 'none' && (iq.value || it.value === 'open_text') ? el('div', {}, el('b', {}, iq.value || 'Việt tự viết lại tại đây'), el('div', {}, ...io.value.split('\n').filter(Boolean).map(o => bd(o)))) : '') };
  [c, iq, io, it].forEach(x => x.addEventListener('input', draw)); draw();
  const payload = () => ({ ...(L.kind === 'quote' ? { quote_translation: tr.value.trim() || null } : {}), title: t.value.trim(), subject: t.value.trim(), content: c.value, chapter: ch.value || null, language: lg.value, interaction_type: it.value, interaction_question: it.value === 'none' ? null : (iq.value.trim() || null), interaction_options: it.value === 'none' ? [] : io.value.split('\n').map(x => x.trim()).filter(Boolean), song_id: songSel.value || null });
  const run = async (fn, ok) => { msg.className = 'msg'; msg.textContent = 'Đang lưu…'; try { await fn(); msg.className = 'msg ok'; msg.textContent = ok || 'Đã lưu.' } catch (e) { msg.textContent = e.message || String(e) } };
  const upd = async o => { const { error } = await sb.from('letters').update(o).eq('id', id); if (error) throw error };
  const saveMedia = async () => { await sb.from('letter_media').delete().eq('letter_id', id); if (ms.value) { const { error } = await sb.from('letter_media').insert({ letter_id: id, media_id: ms.value, position: 0 }); if (error) throw error } };
  const btn = (n, cls, f) => el('button', { class: 'btn ' + cls, onclick: f }, n);
  const acts = lock ? [] : [
    btn('Lưu', 'pri', () => run(async () => { if (!t.value.trim()) throw new Error('Hãy nhập tiêu đề'); if (!['none', 'open_text'].includes(it.value) && !iq.value.trim()) throw new Error('Hãy nhập câu hỏi cho kiểu tương tác này'); await upd(payload()); await saveMedia() })),
    btn('Duyệt' + (L.kind === 'quote' ? '' : ' và lên lịch'), 'pri', () => run(async () => { if (!t.value.trim() || !c.value.trim()) throw new Error('Thư cần có tiêu đề và nội dung trước khi duyệt');
      if ((L.status === 'held' || BAD.test(c.value + t.value)) && !confirm('Thư này ' + (L.hold_reason ? 'đang bị giữ: ' + L.hold_reason : 'có từ nhạy cảm') + '. Anh đã đọc kỹ và vẫn muốn duyệt?')) throw new Error('Đã hủy duyệt');
      await upd({ ...payload(), status: sc.value ? 'scheduled' : 'approved', approved_at: new Date().toISOString(), scheduled_at: sc.value ? new Date(sc.value).toISOString() : null, hold_reason: null }); await saveMedia() }, 'Đã duyệt. Hệ thống sẽ gửi theo lịch (Bước 4).')),
    btn('Về bản nháp', '', () => run(() => upd({ status: 'draft', approved_at: null, scheduled_at: null }), 'Đã đưa về bản nháp.')),
    btn('Tạo lại', '', () => run(async () => { if (L.author_type === 'human' && !confirm('Thư này do anh tự viết. Nhờ AI viết một bản khác và lưu trữ bản này?')) throw new Error('Đã hủy'); msg.textContent = 'Đang nhờ AI viết lại…'; const n = (await generate(L.kind, lg.value, L.special_date_id, 1))[0]; await upd({ status: 'archived' }); edit(root, n.id) })),
    btn('Lưu trữ', '', () => run(async () => { await upd({ status: 'archived' }); lettersView(root) })),
    btn('Xóa', 'bad', async () => { if (confirm('Xóa thư này? Không thể hoàn tác.')) { const { error } = await sb.from('letters').delete().eq('id', id); if (error) alert(error.message); else lettersView(root) } })];
  const chk = L.safety_checks || {};
  root.replaceChildren(
    el('div', { class: 'row sp' }, btn('← Danh sách', '', () => lettersView(root)), el('div', {}, bd(KD[L.kind]), bd(ST[L.status], L.status === 'held' ? 'bad' : L.status === 'sent' ? 'ok' : ''), L.auto_send ? bd('tự gửi nếu qua kiểm tra') : '')),
    L.hold_reason ? el('p', { class: 'msg' }, 'Đang bị giữ: ' + L.hold_reason) : '', lock ? el('p', { class: 'mute' }, 'Thư đã gửi, nội dung được khóa.') : '',
    L.status === 'sent' ? el('p', { class: 'mute' }, L.first_opened_at ? 'Việt đã mở thư lúc ' + fmt(L.first_opened_at) + (L.last_opened_at && L.last_opened_at !== L.first_opened_at ? ' (lần gần nhất: ' + fmt(L.last_opened_at) + ')' : '') + '. Thông tin này chỉ để anh biết thư đã đến, không có ý nghĩa nào khác.' : 'Việt chưa mở thư này. Điều đó không có ý nghĩa gì ngoài việc thư chưa hiện trên máy anh ấy.') : '',
    L.kind === 'quote' ? el('p', { class: 'mute' }, 'Tác giả: ' + (L.quote_author || '—') + ' · Chủ đề: ' + (L.quote_theme || '—') + ' · ', ...(/https?:\/\/\S+/.test(L.quote_source || '') ? [el('a', { href: L.quote_source.match(/https?:\/\/\S+/)[0], target: '_blank', rel: 'noopener' }, 'Xem nguồn')] : [])) : '',
    el('div', { class: 'two' }, el('div', { class: 'card' }, el('div', { class: 'f big' }, lab('Tiêu đề', t), lab('Nội dung', c), L.kind === 'quote' ? lab('Bản dịch', tr) : '', lab('Chương', ch), lab('Ngôn ngữ', lg), lab('Kiểu tương tác', it), lab('Câu hỏi (không bắt buộc nếu chọn Viết tự do)', iq), lab('Các lựa chọn (mỗi dòng một mục)', io), lab('Ngày giờ gửi (để trống = hệ thống chọn ngẫu nhiên)', sc), lab('Media đính kèm', ms), lab('Nhạc đi kèm', songSel)), el('div', { class: 'row' }, ...acts, btn('Gửi thử cho tôi', '', () => run(async () => { const { data, error } = await sb.functions.invoke('send-due', { body: { action: 'test', letter_id: id } }); if (error || (data && data.error)) throw new Error(await fnErr(error, data)) }, 'Đã gửi thử tới Gmail của anh (bản đã lưu).'))), msg),
      el('div', {}, pv, chk.main_message ? el('div', { class: 'card' }, el('b', {}, 'Thông điệp chính'), el('p', {}, chk.main_message), el('div', { class: 'mute' }, 'Chủ đề: ' + (chk.theme || ''))) : '', el('div', { class: 'card' }, el('b', {}, 'Context used'), el('div', {}, ...(used.length ? used.map(u => bd(u)) : [el('span', { class: 'mute' }, 'AI không ghi nhận mục ngữ cảnh nào.')]))),
        el('div', { class: 'card' }, el('b', {}, 'Kiểm tra an toàn'), ...Object.keys(CHK).map(k => { const good = ['length_ok', 'accents_ok', 'language_ok'].includes(k) ? chk[k] !== false : !chk[k]; return el('div', { class: 'mute', style: 'color:var(--' + (good ? 'ok' : 'bad') + ')' }, (good ? '✓ ' : '✗ ') + CHK[k]) })))));
}

async function respView(root) {
  root.replaceChildren(); const { data, error } = await sb.from('responses').select('*, letters(title)').order('created_at', { ascending: false });
  if (error) { root.append(el('p', { class: 'msg' }, error.message)); return }
  root.append(el('p', { class: 'mute' }, 'Câu trả lời của Việt. Không có điểm số hay thống kê mở thư: im lặng không có nghĩa gì cả.'));
  (data || []).forEach(r => { const n = el('input', { type: 'text', placeholder: 'Ghi chú của anh' }), u = el('input', { type: 'checkbox' }); n.value = r.admin_note || ''; u.checked = r.use_as_ai_context;
    const save = async () => { const { error } = await sb.from('responses').update({ admin_note: n.value, use_as_ai_context: u.checked }).eq('id', r.id); if (error) alert(error.message) };
    n.addEventListener('change', save); u.addEventListener('change', save);
    root.append(el('div', { class: 'card' }, el('b', {}, r.letters ? r.letters.title : ''), el('div', { class: 'mute' }, fmt(r.created_at)), el('p', {}, r.selected_option || '', r.selected_option && r.response_text ? ' — ' : '', r.response_text || ''), el('div', { class: 'f' }, lab('Ghi chú', n), el('label', { class: 'chk' }, 'Dùng làm ngữ cảnh cho AI', u)))) });
  if (!(data || []).length) root.append(el('p', { class: 'mute' }, 'Chưa có phản hồi.'));
}

const sdView = r => crud(r, 'special_dates', [['name', 'Tên dịp', 'text'], ['event_date', 'Ngày', 'date'], ['kind', 'Loại', 'sel', SK], ['recurring_yearly', 'Lặp hằng năm', 'chk'], ['note', 'Ghi chú cho AI: ý nghĩa của dịp, điều anh muốn nói (không ghi chi tiết sức khỏe)', 'area']], 'event_date',
  x => [el('b', {}, x.name), el('div', { class: 'mute' }, SK[x.kind] + ' · ' + x.event_date + (x.recurring_yearly ? ' · lặp hằng năm' : '')), el('p', {}, x.note)]);

function backupCard() {
  const b = el('button', { class: 'btn', onclick: async e => { e.target.disabled = true;
    const [x, y] = await Promise.all([sb.from('letters').select('*').order('created_at'), sb.from('responses').select('*').order('created_at')]);
    if (x.error || y.error) alert((x.error || y.error).message);
    else { const url = URL.createObjectURL(new Blob([JSON.stringify({ exported_at: new Date().toISOString(), letters: x.data, responses: y.data }, null, 2)], { type: 'application/json' })), a = el('a', { href: url, download: 'dear-viet-backup-' + new Date().toISOString().slice(0, 10) + '.json' }); document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url) }
    e.target.disabled = false } }, 'Xuất toàn bộ thư và câu trả lời (JSON)');
  return el('div', { class: 'card row sp' }, el('div', {}, el('b', {}, 'Sao lưu'), el('div', { class: 'mute' }, 'Tải về một file chứa mọi thư và câu trả lời. Nên làm mỗi tháng.')), b);
}

async function setView(root) {
  root.replaceChildren(); const { data } = await sb.from('settings').select('*').eq('id', 1).single(), num = ['quote_stock_target', 'buffer_weeks', 'media_reuse_days', 'min_interactive_percent'];
  const def = [['paused', 'Tạm dừng mọi lịch gửi', 'chk'], ['default_language', 'Ngôn ngữ mặc định', 'sel', LG], ['voice_guide', 'Hướng dẫn giọng văn (AI đọc mỗi lần viết, nên ngắn gọn, không ghi chi tiết sức khỏe)', 'area'], ['quote_stock_target', 'Số trích dẫn mục tiêu (chỉ dùng nếu bật lịch tự tìm bằng AI)', 'text'], ['send_window_start', 'Giờ bắt đầu gửi (HH:MM, giờ Việt Nam)', 'text'], ['send_window_end', 'Giờ kết thúc gửi (HH:MM)', 'text'], ['buffer_weeks', 'Số tuần thư duyệt sẵn mục tiêu', 'text'], ['media_reuse_days', 'Số ngày không dùng lại cùng media', 'text'], ['min_interactive_percent', 'Tỷ lệ thư tương tác tối thiểu (%)', 'text']];
  root.append(backupCard(), form(def, data, async d => { num.forEach(k => { d[k] = parseInt(d[k], 10); if (isNaN(d[k])) delete d[k] }); const { error } = await sb.from('settings').update(d).eq('id', 1); if (error) throw error; await setView(root); root.prepend(el('p', { class: 'msg ok' }, 'Đã lưu.')) }));
}
async function hubView(root) {
  root.replaceChildren();
  const sub = { gen: ['Chung', r => setView(r)], story: ['Our Story', r => V.ctx(r)], scn: ['Kịch bản', r => V.scn(r)], sd: ['Ngày đặc biệt', r => sdView(r)], media: ['Thư viện ảnh', r => V.media(r)], songs: ['Album nhạc', r => songsView(r)] };
  const bar = el('div', { class: 'row', style: 'margin-bottom:14px' }), pane = el('div');
  const show = k => { window._hub = k; bar.replaceChildren(...Object.entries(sub).map(([x, [n]]) => el('button', { class: 'btn', 'aria-pressed': String(x === k), onclick: () => show(x) }, n))); pane.replaceChildren(); sub[k][1](pane) };
  root.append(bar, pane); show(sub[window._hub] ? window._hub : 'gen');
}
async function songsView(root){
  root.replaceChildren(el('p',{class:'mute'},'Đang tải…'));
  const [songs, yts] = await Promise.all([
    sb.from('songs').select('*').order('added_at',{ascending:false}),
    sb.from('media').select('*').eq('media_type','youtube').order('created_at',{ascending:false})
  ]);
  if(songs.error){root.replaceChildren(el('p',{class:'msg'},songs.error.message));return}
  const S = songs.data||[], Y = yts.data||[];
  const already = new Set(S.map(s=>s.url));
  const migBtn = el('button',{class:'btn pri',onclick:async e=>{
    e.disabled=true;
    const toMigrate = Y.filter(y=>!already.has(y.url));
    if(!toMigrate.length){e.disabled=false;root.replaceChildren(el('p',{class:'msg ok'},'Không có YouTube mới nào để chuyển.'));setTimeout(()=>songsView(root),800);return}
    const rows = toMigrate.map(y=>({url:y.url,title:y.title||'YouTube video',artist:y.notes||null,added_by:'admin',added_at:y.created_at,year:2027}));
    const {error} = await sb.from('songs').insert(rows);
    if(error){alert(error.message);e.disabled=false;return}
    // Xóa youtube đã migrate khỏi media (tùy chọn: để lại để tham khảo)
    // await sb.from('media').delete().in('id',toMigrate.map(y=>y.id));
    e.disabled=false;
    root.replaceChildren(el('p',{class:'msg ok'},`Đã chuyển ${rows.length} bài YouTube từ Thư viện ảnh sang Album nhạc.`));
    setTimeout(()=>songsView(root),800);
  }},`Chuyển YouTube từ Thư viện ảnh (${toMigrate.length||Y.filter(y=>!already.has(y.url)).length})`);
  const draw = ()=>{
    const migCount = Y.filter(y=>!already.has(y.url)).length;
    migBtn.textContent = `Chuyển YouTube từ Thư viện ảnh (${migCount})`;
    root.replaceChildren(
      el('div',{class:'row sp'},
        el('button',{class:'btn pri',onclick:()=>openSong(null)},'+ Thêm bài mới'),
        migBtn
      ),
      el('div',{class:'mute'},Y.length?`Có ${Y.length} bài YouTube trong Thư viện ảnh, ${migCount} bài chưa chuyển.`:''),
      el('div',{class:'grid'},...S.map(s=>el('div',{class:'card'},
        el('div',{class:'row sp'},
          el('div',{},
            el('b',{},s.title),
            el('div',{class:'mute'},[s.url,s.added_by==='viet'?'Việt':'Anh'].join(' · '))
          ),
          el('div',{class:'row'},
            el('button',{class:'btn',onclick:()=>openSong(s)},'Sửa'),
            el('button',{class:'btn bad',onclick:async()=>{if(confirm('Xóa bài này?')){const {error}=await sb.from('songs').delete().eq('id',s.id);if(error){alert(error.message);return}songsView(root)}},'Xóa')
          )
        )
      )))||el('p',{class:'mute'},'Chưa có bài nhạc nào.')
    );
  };
  function openSong(row){
    const def=[['url','Link nhạc','text'],['title','Tên bài','text'],['artist','Ca sĩ','text'],['added_by','Thêm bởi','sel',{'admin':'Anh','viet':'Việt'}]];
    const init = row?{url:row.url,title:row.title,artist:row.artist||'',added_by:row.added_by||'admin'}:null;
    const f=form(def,init,async d=>{
      if(row){const {error}=await sb.from('songs').update(d).eq('id',row.id);if(error){throw error}}
      else{const {error}=await sb.from('songs').insert(d);if(error){throw error}}
      songsView(root);
    },()=>songsView(root));
    root.replaceChildren(f);
  }
  draw();
}

window.DVX = { hub: hubView, batch: batchView, over: overView, letters: lettersView, resp: respView, sd: sdView, set: setView, songs: songsView };
})();
