'use client';
import { useRef, useState } from 'react';
import { Shirt, Plus, Move, Save, Send, Download, Pencil, RotateCcw, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from './context';
import { TeamCrest, Spinner } from './ui';
import { positionLabels } from '@/lib/stats';
import type { Lineup } from '@/lib/data';
import { playersForSquad } from '@/lib/player-squads';

const formations: Record<string, number[]> = {
  '4-3-3': [4, 3, 3],
  '4-4-2': [4, 4, 2],
  '3-5-2': [3, 5, 2],
  '4-2-3-1': [4, 2, 3, 1],
  '3-4-3': [3, 4, 3],
  '5-3-2': [5, 3, 2],
};

function formationPositions(formation: string) {
  const rows = formations[formation] || formations['4-3-3'];
  const coords = [{ x: 50, y: 89 }];
  rows.forEach((count, row) => {
    for (let i = 0; i < count; i++) {
      coords.push({
        x: count === 1 ? 50 : 14 + (i * 72) / (count - 1),
        y: 71 - row * (rows.length === 4 ? 17 : 24),
      });
    }
  });
  return coords;
}

export function LineupBuilder({ matchId, teamId }: { matchId: number; teamId: number }) {
  const { data, act, openExport, notify } = useApp();
  const team = data.teams.find(t => t.id === teamId)!;
  const saved = data.lineups.find(l => l.matchId === matchId && l.teamId === teamId);
  const canEdit =
    data.me?.role === 'super' ||
    Boolean((data.me as { permissions?: Record<string, boolean> })?.permissions?.canEditAnyLineup) ||
    (data.me?.role === 'team' && data.me.teamId === teamId);

  const [editing, setEditing] = useState(false);
  const [formation, setFormation] = useState(saved?.formation || '4-3-3');
  const [positions, setPositions] = useState<Lineup['positions']>(saved?.positions || []);
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const pitchRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);

  const players = playersForSquad(data, teamId);
  const coords = formationPositions(formation);
  const visible = editing ? positions : saved?.published ? saved.positions : [];
  const canShowPitch = editing || saved?.published;

  function mark() {
    setDirty(true);
  }

  function coordinates(e: { clientX: number; clientY: number }) {
    const rect = pitchRef.current!.getBoundingClientRect();
    return {
      x: Math.max(7, Math.min(93, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(6, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  }

  function placePlayer(playerId: number, point: { x: number; y: number }) {
    if (!players.some(p => p.id === playerId)) return;
    setPositions(previous => {
      const existing = previous.find(p => p.playerId === playerId);
      const nearest = previous.find(p => p.playerId !== playerId && Math.hypot(p.x - point.x, p.y - point.y) < 9);
      if (existing && nearest) {
        return previous.map(p =>
          p.playerId === playerId
            ? { ...p, x: nearest.x, y: nearest.y }
            : p.playerId === nearest.playerId
              ? { ...p, x: existing.x, y: existing.y }
              : p
        );
      }
      if (existing) return previous.map(p => (p.playerId === playerId ? { ...p, ...point } : p));
      if (nearest) return previous.map(p => (p.playerId === nearest.playerId ? { ...p, playerId } : p));
      if (previous.length < 11) return [...previous, { playerId, ...point }];
      return previous;
    });
    mark();
  }

  function changeFormation(value: string) {
    setFormation(value);
    const next = formationPositions(value);
    setPositions(previous => previous.map((p, i) => ({ ...p, ...(next[i] || { x: 50, y: 50 }) })));
    mark();
  }

  function suggest() {
    const order = ['GK', 'DEF', 'MID', 'FW'];
    const roster = [...players].sort((a, b) => order.indexOf(a.position) - order.indexOf(b.position)).slice(0, 11);
    if (roster.length < 11) {
      notify('أضف 11 لاعباً إلى الفريق قبل اقتراح التشكيلة', true);
      return;
    }
    setPositions(roster.map((p, i) => ({ playerId: p.id, ...coords[i] })));
    mark();
  }

  async function save(publish: boolean) {
    if (publish && positions.length !== 11) {
      notify('اختر 11 لاعباً قبل نشر التشكيلة', true);
      return;
    }
    setBusy(true);
    const result = await act('lineup.save', { matchId, teamId, formation, positions, published: publish });
    setBusy(false);
    if (result) {
      setDirty(false);
      if (publish) setEditing(false);
    }
  }

  return (
    <div>
      {/* شريط معلومات التشكيلة وزر التحرير */}
      <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
        <div className="flex items-center gap-2">
          <TeamCrest team={team} size={30} />
          <h3 className="text-sm font-bold">تشكيلة {team.name}</h3>
          <span className={`badge ${editing ? 'badge-gold' : saved?.published ? 'badge-green' : 'badge-muted'}`}>
            {editing ? (dirty ? 'مسودة غير محفوظة' : 'وضع التحرير') : saved?.published ? 'رسمية معتمدة' : 'لم تُعلن بعد'}
          </span>
        </div>
        <div className="flex gap-2 flex-wrap">
          {canEdit && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                if (editing) {
                  setPositions(saved?.positions || []);
                  setFormation(saved?.formation || '4-3-3');
                  setDirty(false);
                }
                setEditing(!editing);
              }}
            >
              {editing ? <X size={14} /> : <Pencil size={14} />}
              {editing ? 'إغلاق المحرر' : saved ? 'تعديل التشكيلة' : 'بناء التشكيلة'}
            </button>
          )}
          {saved?.published && (
            <button
              className="btn btn-ghost btn-sm"
              disabled={visible.length !== 11}
              onClick={() => openExport({ kind: 'lineup', id: matchId, teamId })}
            >
              <Download size={14} />
              حفظ التشكيلة
            </button>
          )}
        </div>
      </div>

      {/* في حال لم تُنشر التشكيلة بعد والمحرر مغلق */}
      {!canShowPitch ? (
        <div className="panel p-8 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-full bg-mint/10 flex items-center justify-center mint">
            <Shirt size={24} />
          </div>
          <h4 className="text-sm font-bold">التشكيلة لم تُعلن بعد</h4>
          <p className="text-xs muted max-w-sm">
            {canEdit
              ? `أنت تملك صلاحية إدارة الفريق. اضغط على الزر أدناه لاختيار 11 لاعباً ونشر التشكيلة للجماهير.`
              : `سيُنشر اختيار المدرب هنا قبل انطلاق المباراة. تابع تفاصيل المواجهة وأخبار الفريق.`}
          </p>
          {canEdit && (
            <button className="btn btn-primary btn-sm mt-2" onClick={() => setEditing(true)}>
              <Pencil size={14} />
              بناء تشكيلة {team.name} الآن
            </button>
          )}
        </div>
      ) : (
        /* عرض الملعب ومحرر التشكيلة */
        <div className={editing ? 'lineup-layout' : 'max-w-lg mx-auto'}>
          <div>
            <div className="flex justify-between items-center mb-3 text-xs">
              <span className="muted">خطة اللعب</span>
              {editing ? (
                <select
                  className="input !w-32 !min-h-8 !py-1"
                  value={formation}
                  onChange={e => changeFormation(e.target.value)}
                  aria-label="خطة اللعب"
                >
                  {Object.keys(formations).map(f => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              ) : (
                <strong className="mint num" dir="ltr">
                  {saved?.formation}
                </strong>
              )}
            </div>

            <div
              ref={pitchRef}
              className="pitch"
              onDragOver={e => {
                if (editing) e.preventDefault();
              }}
              onDrop={e => {
                if (!editing) return;
                e.preventDefault();
                const id = Number(e.dataTransfer.getData('text/plain'));
                if (id) placePlayer(id, coordinates(e));
              }}
              onPointerDown={e => {
                if (!editing || !selected || (e.target as HTMLElement).closest('[data-player],button')) return;
                placePlayer(selected, coordinates(e));
              }}
            >
              <div className="pitch-lines">
                <div className="pitch-center" />
                <div className="pitch-circle" />
                <div className="pitch-box top" />
                <div className="pitch-box bottom" />
                <div className="pitch-smallbox top" />
                <div className="pitch-smallbox bottom" />
              </div>

              {editing &&
                coords.map(
                  (point, i) =>
                    !visible.some(p => Math.hypot(p.x - point.x, p.y - point.y) < 7) && (
                      <button
                        key={i}
                        className="lineup-slot"
                        style={{ left: `${point.x}%`, top: `${point.y}%` }}
                        aria-label={`مركز لاعب ${i + 1}، انقر لوضع اللاعب المحدد`}
                        onClick={() => {
                          if (selected) placePlayer(selected, point);
                          else notify('اختر لاعباً من قائمة الفريق أولاً');
                        }}
                      >
                        <Plus size={15} />
                      </button>
                    )
                )}

              {visible.map(pos => {
                const player = players.find(p => p.id === pos.playerId);
                if (!player) return null;
                return (
                  <div
                    key={player.id}
                    data-player="true"
                    className="pitch-player"
                    style={{
                      left: `${pos.x}%`,
                      top: `${pos.y}%`,
                      outline: selected === player.id && editing ? '2px solid #e9ce83' : undefined,
                      borderRadius: 7,
                    }}
                    role={editing ? 'button' : undefined}
                    tabIndex={editing ? 0 : undefined}
                    aria-label={`${player.name}، رقم ${player.number}، ${positionLabels[player.position]}`}
                    onKeyDown={e => {
                      if (!editing) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelected(player.id);
                      }
                      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
                        e.preventDefault();
                        placePlayer(player.id, {
                          x: pos.x + (e.key === 'ArrowLeft' ? -2 : e.key === 'ArrowRight' ? 2 : 0),
                          y: pos.y + (e.key === 'ArrowUp' ? -2 : e.key === 'ArrowDown' ? 2 : 0),
                        });
                      }
                    }}
                    onPointerDown={e => {
                      if (!editing) return;
                      e.stopPropagation();
                      e.preventDefault();
                      try {
                        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      } catch {
                        /* ignore touch capture */
                      }
                      drag.current = { id: player.id, x: e.clientX, y: e.clientY, moved: false };
                      setSelected(player.id);
                      (e.currentTarget as HTMLElement).style.zIndex = '6';
                    }}
                    onPointerMove={e => {
                      if (!editing || !drag.current || drag.current.id !== player.id) return;
                      if (Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) > 4) {
                        drag.current.moved = true;
                        placePlayer(player.id, coordinates(e));
                      }
                    }}
                    onPointerUp={e => {
                      if (!editing) return;
                      try {
                        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                        }
                      } catch {
                        /* ignore */
                      }
                      drag.current = null;
                      (e.currentTarget as HTMLElement).style.zIndex = '';
                    }}
                    onPointerCancel={() => {
                      drag.current = null;
                    }}
                  >
                    <div className="pitch-shirt">
                      <Shirt fill={player.position === 'GK' ? '#e9ce83' : team.color} />
                      <b>{player.number}</b>
                    </div>
                    <span className="pitch-player-name">{player.name.split(' ').slice(0, 2).join(' ')}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {editing && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs">
                  لاعبو الفريق <span className="muted">({positions.length}/11)</span>
                </h4>
                <button className="text-link !text-[10px]" onClick={suggest}>
                  <RotateCcw size={12} />
                  اقتراح تشكيلة
                </button>
              </div>

              <div className="bench-list">
                {players.map(p => (
                  <button
                    key={p.id}
                    className={`bench-player ${selected === p.id ? 'selected' : ''}`}
                    draggable
                    onDragStart={e => {
                      e.dataTransfer.setData('text/plain', String(p.id));
                      setSelected(p.id);
                    }}
                    onClick={() => setSelected(p.id)}
                  >
                    <span className="w-7 h-7 rounded bg-mint/10 flex items-center justify-center mint font-bold">
                      {p.number}
                    </span>
                    <span className="flex-1">
                      {p.name}
                      <small className="block text-[9px] muted">{positionLabels[p.position]}</small>
                    </span>
                    {positions.some(pos => pos.playerId === p.id) ? (
                      <CheckCircle2 size={13} className="mint" />
                    ) : (
                      <Plus size={13} className="muted" />
                    )}
                  </button>
                ))}
              </div>

              {selected && positions.some(p => p.playerId === selected) && (
                <button
                  className="btn btn-ghost btn-sm w-full mt-3"
                  onClick={() => {
                    setPositions(previous => previous.filter(p => p.playerId !== selected));
                    mark();
                  }}
                >
                  إخراج اللاعب المحدد
                </button>
              )}

              <div className="text-[10px] muted leading-6 mt-3 flex gap-2">
                <Move size={15} className="shrink-0 mt-1" />
                اسحب اللاعب إلى الملعب، أو اختره ثم اضغط على مركزه. على الهاتف: المس اللاعب ثم المس المكان، أو اسحبه بإصبعك. وعلى الحاسوب استخدم الأسهم لتحريك اللاعب المحدد بدقة.
              </div>
            </div>
          )}
        </div>
      )}

      {editing ? (
        <div className="flex flex-wrap gap-3 mt-5 pt-5 border-t border-slate-600/40">
          <button
            className="btn btn-primary"
            disabled={busy || positions.length !== 11}
            onClick={() => save(true)}
          >
            {busy ? <Spinner /> : <Send size={16} />}
            نشر التشكيلة للجماهير
          </button>
          <button className="btn btn-secondary" disabled={busy} onClick={() => save(false)}>
            <Save size={15} />
            حفظ كمسودة
          </button>
          <span className="text-[10px] muted self-center mr-auto">
            {positions.length === 11
              ? 'التشكيلة مكتملة وجاهزة للنشر'
              : `اختر ${11 - positions.length} لاعبين إضافيين`}
          </span>
        </div>
      ) : (
        saved?.published && (
          <p className="text-[10px] muted mt-4 flex items-center justify-center gap-2">
            <Info size={13} />
            التشكيلة الرسمية المنشورة من إدارة الفريق
          </p>
        )
      )}
    </div>
  );
}
