// Letter editor, overview, responses, special dates and settings screens (loaded before the main script; registers screens in window.DVX)
(() => {
const ST = { draft: 'Bản nháp', approved: 'Đã duyệt', scheduled: 'Đã lên lịch', sending: 'Đang gửi', sent: 'Đã gửi', failed: 'Lỗi', archived: 'Lưu trữ', held: 'Giữ lại' };
const KD = { quote: 'Trích dẫn', letter: 'Thư tuần', special: 'Dịp đặc biệt' };
const LG = { vi: 'Tiếng Việt', en: 'English', zh: '中文', fr: 'Français', ja: '日本語' };
const IT = { none: 'Không tương tác', multiple_choice: 'Chọn đáp án', open_text: 'Viết tự do', destination: 'Chọn điểm đến', music: 'Gợi ý nhạc', activity: 'Hoạt động chung', date: 'Chọn ngày', poll: 'Bình chọn' };
const SK = { birthday: 'Sinh nhật', holiday: 'Ngày lễ', anniversary: 'Kỷ niệm', other: 'Khác' };
const CHK = { health: 'Không nhắc sức khỏe', grim: 'Không chia tay / đếm ngược', pressure: 'Không hối thúc', length_ok: 'Độ dài phù hợp' };
const BAD = /ung thư|bệnh|điều trị|tạm biệt|lần cuối|đếm ngược|cancer|chemo|goodbye|farewell|last chance/i;
const stl = document.createElement('style'); stl.textContent = '...nội dung CSS giữ nguyên...'; document.head.append(stl);.pv{font:italic 400 19px/1.7 "Cormorant Garamond",serif}.pv p{margin:0 0 .8em}.two{display:grid;grid-template-columns:1.4fr 1fr;gap:14px}@media(max-width:760px){.two{grid-template-columns:1fr}}.f label{min-width:0}.f textarea{min-height:90px}.big textarea{min-height:260px}'));
const fmt = d => d ? new Date(d).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }) : '';
const mk = (o, v) => { const s = el('select', {}, Object.entries(o).map(([k, n]) => el('option', { value: k }, n))); s.value = v; return s };
const lab = (t, i) => el('label', {}, t, i);
const bd = (t, c) => el('span', { class: 'tag', style: c ? 'color:var(--' + c + ');border-color:var(--' + c + ')' : '' }, t);
async function fnErr(error, data) { if (data && data.error) return data.error; try { return (await error.context.json()).error || error.message } catch (e) { return error.message } }
async function generate(kind, language, special) {
  const { data, error } = await sb.functions.invoke('generate-letter', { body: { kind, language, special_date_id: special || undefined } });
  if (error || (data && data.error)) throw new Error(await fnErr(error, data));
  return data.letter;
}

async function overView(root) {
  root.replaceChildren();
  const [all, buf, inter, notes, setg, sd] = await Promise.all([
    sb.from('letters').select('id,kind,status,auto_send'), sb.from('v_letter_buffer').select('*').maybeSingle(), sb.from('v_interactive_30d').select('*').maybeSingle(),
    sb.from('admin_notifications').select('*').is('read_at', null).order('created_at', { ascending: false }), sb.from('settings').select('paused').eq('id', 1).single(), sb.from('special_dates').select('*')]);
  const L = all.data || [], b = buf.data || { approved_ahead: 0, target_weeks: 4 }, i = inter.data || { sent_letters: 0, interactive_letters: 0 };
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const nx = (sd.data || []).map(s => { const d = new Date(s.event_date + 'T00:00:00'); if (s.recurring_yearly) { d.setFullYear(today.getFullYear()); if (d < today) d.setFullYear(today.getFullYear() + 1) } return { s, d } }).filter(x => x.d >= today).sort((a, c) => a.d - c.d)[0];
  const stat = (n, t) => el('div', { class: 'card' }, el('b', { style: 'font-size:24px' }, n), el('div', { class: 'mute' }, t));
  const pause = el('input', { type: 'checkbox' }); pause.checked = !!(setg.data && setg.data.paused);
  const ps = el('b', {}, pause.checked ? 'ĐANG TẠM DỪNG' : 'Đang gửi theo lịch');
  pause.addEventListener('change', async () => { const { error } = await sb.from('settings').update({ paused: pause.checked }).eq('id', 1); if (error) { alert(error.message); pause.checked = !pause.checked } ps.textContent = pause.checked ? 'ĐANG TẠM DỪNG' : 'Đang gửi theo lịch' });
  root.append(
    el('div', { class: 'card row sp' }, el('div', {}, el('b', {}, 'Tạm dừng mọi lịch gửi'), el('div', { class: 'mute' }, 'Khi bật, không thư nào được gửi.')), el('label', { class: 'row' }, pause, ps)),
    el('div', { class: 'grid' },
      stat(L.filter(l => l.status === 'draft' && !l.auto_send).length, 'bản nháp chờ duyệt'), stat(L.filter(l => l.status === 'held').length, 'thư bị giữ lại'),
      stat(b.approved_ahead + '/' + b.target_weeks, 'thư tuần đã duyệt sẵn / mục tiêu (tuần)'), stat(L.filter(l => l.status === 'sent').length, 'thư đã gửi'),
      stat(i.sent_letters ? Math.round(100 * i.interactive_letters / i.sent_letters) + '%' : '—', 'thư tương tác (30 ngày)'),
      stat(nx ? nx.s.name + ' · ' + nx.d.toLocaleDateString('vi-VN') : '—', 'dịp đặc biệt sắp tới')),
    el('h3', {}, 'Thông báo'));
  const nb = el('div'); root.append(nb);
  (notes.data || []).forEach(n => nb.append(el('div', { class: 'card row sp' }, el('div', {}, n.message, el('div', { class: 'mute' }, fmt(n.created_at))),
    el('div', { class: 'row' }, n.letter_id ? el('button', { class: 'btn', onclick: () => { window._open = n.letter_id; go('letters') } }, 'Mở thư') : '', el('button', { class: 'btn', onclick: async () => { await sb.from('admin_notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id); overView(root) } }, 'Đã đọc')))));
  if (!(notes.data || []).length) nb.append(el('p', { class: 'mute' }, 'Không có thông báo mới.'));
}

async function lettersView(root) {
  root.replaceChildren();
  const msg = el('p', { class: 'msg' }), box = el('div');
  const kind = mk(KD, 'letter'), lang = mk(LG, 'vi'), sd = mk({ '': '(không chọn)' }, ''), fl = mk({ open: 'Đang dùng', all: 'Tất cả', ...ST }, 'open');
  const { data: sds } = await sb.from('special_dates').select('id,name,event_date'); (sds || []).forEach(s => sd.append(el('option', { value: s.id }, s.name + ' · ' + s.event_date)));
  const gen = el('button', { class: 'btn pri', onclick: async () => {
    gen.disabled = true; msg.className = 'msg'; msg.textContent = 'Đang nhờ AI viết, mất khoảng 10–30 giây…';
    try { const l = await generate(kind.value, lang.value, sd.value); edit(root, l.id) } catch (e) { msg.textContent = e.message; gen.disabled = false } } }, 'Nhờ AI viết');
  async function list() {
    const { data, error } = await sb.from('letters').select('*').order('created_at', { ascending: false }); if (error) { msg.textContent = error.message; return }
    const rows = data.filter(l => fl.value === 'all' || (fl.value === 'open' ? l.status !== 'archived' : l.status === fl.value));
    box.replaceChildren(...rows.map(l => el('div', { class: 'card row sp' }, el('div', {}, el('b', {}, l.title), el('div', {}, bd(KD[l.kind]), bd(ST[l.status], l.status === 'held' || l.status === 'failed' ? 'bad' : l.status === 'sent' ? 'ok' : ''), l.auto_send ? bd('tự gửi') : '', bd(LG[l.language])),
      el('div', { class: 'mute' }, l.hold_reason || (l.scheduled_at ? 'Lịch: ' + fmt(l.scheduled_at) : fmt(l.created_at)))), el('button', { class: 'btn', onclick: () => edit(root, l.id) }, 'Mở'))));
    if (!rows.length) box.append(el('p', { class: 'mute' }, 'Chưa có thư nào.'));
  }
  fl.addEventListener('change', list);
  root.append(el('div', { class: 'card' }, el('b', {}, 'Tạo thư mới bằng AI'), el('div', { class: 'f' }, lab('Loại', kind), lab('Ngôn ngữ', lang), lab('Dịp đặc biệt (nếu có)', sd)), gen), msg, el('div', { class: 'row' }, lab('Hiển thị', fl)), box);
  await list();
  if (window._open) { const id = window._open; window._open = null; edit(root, id) }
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
  const [used, lm, am] = await Promise.all([ctxUsed(id), sb.from('letter_media').select('media_id').eq('letter_id', id), sb.from('media').select('id,title,media_type,approved_for_ai').order('created_at', { ascending: false })]);
  const lock = ['sending', 'sent'].includes(L.status), msg = el('p', { class: 'msg' });
  const t = el('input', { type: 'text' }), s = el('input', { type: 'text' }), c = el('textarea', { rows: 12 }), ch = mk({ '': '(không)', little_things: 'Little Things', places_to_go: 'Places to Go', your_world_my_world: 'Your World, My World', adventures_together: 'Adventures Together', always_becoming: 'Always Becoming' }, L.chapter || ''),
    lg = mk(LG, L.language), it = mk(IT, L.interaction_type), iq = el('input', { type: 'text' }), io = el('textarea', { rows: 4 }), sc = el('input', { type: 'datetime-local' }), ms = mk({ '': '(không gắn media)', ...Object.fromEntries((am.data || []).map(m => [m.id, (m.media_type === 'photo' ? 'Ảnh: ' : 'YouTube: ') + m.title + (m.approved_for_ai ? '' : ' (chưa duyệt cho AI)')])) }, (lm.data && lm.data[0] && lm.data[0].media_id) || '');
  t.value = L.title; s.value = L.subject; c.value = L.content; iq.value = L.interaction_question || ''; io.value = (L.interaction_options || []).join('\n');
  if (L.scheduled_at) sc.value = new Date(new Date(L.scheduled_at).getTime() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  [t, s, c, ch, lg, it, iq, io, sc, ms].forEach(x => x.disabled = lock);
  const pv = el('div', { class: 'card pv' }), draw = () => { pv.replaceChildren(el('small', { class: 'mute' }, 'Xem trước'), ...c.value.split(/\n+/).filter(Boolean).map(p => el('p', {}, p)), it.value !== 'none' && iq.value ? el('div', {}, el('b', {}, iq.value), el('div', {}, ...io.value.split('\n').filter(Boolean).map(o => bd(o)))) : '') };
  [c, iq, io, it].forEach(x => x.addEventListener('input', draw)); draw();
  const payload = () => ({ title: t.value.trim(), subject: s.value.trim(), content: c.value, chapter: ch.value || null, language: lg.value, interaction_type: it.value, interaction_question: it.value === 'none' ? null : (iq.value.trim() || null), interaction_options: it.value === 'none' ? [] : io.value.split('\n').map(x => x.trim()).filter(Boolean) });
  const run = async (fn, ok) => { msg.className = 'msg'; msg.textContent = 'Đang lưu…'; try { await fn(); msg.className = 'msg ok'; msg.textContent = ok || 'Đã lưu.' } catch (e) { msg.textContent = e.message || String(e) } };
  const upd = async o => { const { error } = await sb.from('letters').update(o).eq('id', id); if (error) throw error };
  const saveMedia = async () => { await sb.from('letter_media').delete().eq('letter_id', id); if (ms.value) { const { error } = await sb.from('letter_media').insert({ letter_id: id, media_id: ms.value, position: 0 }); if (error) throw error } };
  const btn = (n, cls, f) => el('button', { class: 'btn ' + cls, onclick: f }, n);
  const acts = lock ? [] : [
    btn('Lưu', 'pri', () => run(async () => { if (it.value !== 'none' && !iq.value.trim()) throw new Error('Hãy nhập câu hỏi tương tác'); await upd(payload()); await saveMedia() })),
    btn('Duyệt' + (L.kind === 'quote' ? '' : ' và lên lịch'), 'pri', () => run(async () => {
      if ((L.status === 'held' || BAD.test(c.value + t.value)) && !confirm('Thư này ' + (L.hold_reason ? 'đang bị giữ: ' + L.hold_reason : 'có từ nhạy cảm') + '. Anh đã đọc kỹ và vẫn muốn duyệt?')) throw new Error('Đã hủy duyệt');
      await upd({ ...payload(), status: sc.value ? 'scheduled' : 'approved', approved_at: new Date().toISOString(), scheduled_at: sc.value ? new Date(sc.value).toISOString() : null, hold_reason: null }); await saveMedia() }, 'Đã duyệt. Hệ thống sẽ gửi theo lịch (Bước 4).')),
    btn('Về bản nháp', '', () => run(() => upd({ status: 'draft', approved_at: null, scheduled_at: null }), 'Đã đưa về bản nháp.')),
    btn('Tạo lại', '', () => run(async () => { msg.textContent = 'Đang nhờ AI viết lại…'; const n = await generate(L.kind, lg.value, L.special_date_id); await upd({ status: 'archived' }); edit(root, n.id) })),
    btn('Lưu trữ', '', () => run(async () => { await upd({ status: 'archived' }); lettersView(root) })),
    btn('Xóa', 'bad', async () => { if (confirm('Xóa thư này? Không thể hoàn tác.')) { const { error } = await sb.from('letters').delete().eq('id', id); if (error) alert(error.message); else lettersView(root) } })];
  const chk = L.safety_checks || {};
  root.replaceChildren(
    el('div', { class: 'row sp' }, btn('← Danh sách', '', () => lettersView(root)), el('div', {}, bd(KD[L.kind]), bd(ST[L.status], L.status === 'held' ? 'bad' : L.status === 'sent' ? 'ok' : ''), L.auto_send ? bd('tự gửi nếu qua kiểm tra') : '')),
    L.hold_reason ? el('p', { class: 'msg' }, 'Đang bị giữ: ' + L.hold_reason) : '', lock ? el('p', { class: 'mute' }, 'Thư đã gửi, nội dung được khóa.') : '',
    el('div', { class: 'two' }, el('div', { class: 'card' }, el('div', { class: 'f big' }, lab('Tiêu đề', t), lab('Chủ đề email', s), lab('Nội dung', c), lab('Chương', ch), lab('Ngôn ngữ', lg), lab('Kiểu tương tác', it), lab('Câu hỏi', iq), lab('Các lựa chọn (mỗi dòng một mục)', io), lab('Ngày giờ gửi (để trống = hệ thống chọn ngẫu nhiên)', sc), lab('Media đính kèm', ms)), el('div', { class: 'row' }, ...acts), msg),
      el('div', {}, pv, el('div', { class: 'card' }, el('b', {}, 'Context used'), el('div', {}, ...(used.length ? used.map(u => bd(u)) : [el('span', { class: 'mute' }, 'AI không ghi nhận mục ngữ cảnh nào.')]))),
        el('div', { class: 'card' }, el('b', {}, 'Kiểm tra an toàn'), ...Object.keys(CHK).map(k => { const good = k === 'length_ok' ? chk[k] !== false : !chk[k]; return el('div', { class: 'mute', style: 'color:var(--' + (good ? 'ok' : 'bad') + ')' }, (good ? '✓ ' : '✗ ') + CHK[k]) })))));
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

const sdView = r => crud(r, 'special_dates', [['name', 'Tên dịp', 'text'], ['event_date', 'Ngày', 'date'], ['kind', 'Loại', 'sel', SK], ['recurring_yearly', 'Lặp hằng năm', 'chk'], ['note', 'Ghi chú', 'area']], 'event_date',
  x => [el('b', {}, x.name), el('div', { class: 'mute' }, SK[x.kind] + ' · ' + x.event_date + (x.recurring_yearly ? ' · lặp hằng năm' : '')), el('p', {}, x.note)]);

async function setView(root) {
  root.replaceChildren(); const { data } = await sb.from('settings').select('*').eq('id', 1).single(), num = ['buffer_weeks', 'media_reuse_days', 'min_interactive_percent'];
  const def = [['paused', 'Tạm dừng mọi lịch gửi', 'chk'], ['default_language', 'Ngôn ngữ mặc định', 'sel', LG], ['voice_guide', 'Hướng dẫn giọng văn (AI đọc mỗi lần viết, nên ngắn gọn, không ghi chi tiết sức khỏe)', 'area'], ['buffer_weeks', 'Số tuần thư duyệt sẵn mục tiêu', 'text'], ['media_reuse_days', 'Số ngày không dùng lại cùng media', 'text'], ['min_interactive_percent', 'Tỷ lệ thư tương tác tối thiểu (%)', 'text']];
  root.append(form(def, data, async d => { num.forEach(k => { d[k] = parseInt(d[k], 10); if (isNaN(d[k])) delete d[k] }); const { error } = await sb.from('settings').update(d).eq('id', 1); if (error) throw error; await setView(root); root.prepend(el('p', { class: 'msg ok' }, 'Đã lưu.')) }));
}
window.DVX = { over: overView, letters: lettersView, resp: respView, sd: sdView, set: setView };
})();
