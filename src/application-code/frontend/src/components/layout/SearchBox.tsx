import { BookOpen, ClipboardList, FileText, Search, Shapes, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { COURSES } from '../../content/courses';
import { useTests } from '../../hooks/queries';
import { useClickOutside } from '../../hooks/useClickOutside';
import { TOPICS, TOPIC_IDS, topicMeta } from '../../lib/topics';
import { NAV } from './nav';

interface Item {
  group: string;
  title: string;
  sub?: string;
  to: string;
  icon: LucideIcon;
  hay: string;
}

const clean = (s: string) => s.toLowerCase().replace(/ё/g, 'е');

export function SearchBox() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const tests = useTests();

  useClickOutside(ref, () => setOpen(false), open);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) || (e.target as HTMLElement).isContentEditable;
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        input.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const index = useMemo<Item[]>(() => {
    const items: Item[] = [];
    for (const n of NAV) items.push({ group: 'Разделы', title: n.label, to: n.to, icon: n.icon, hay: clean(`${n.label} ${n.keywords ?? ''}`) });
    for (const c of COURSES) {
      items.push({ group: 'Курсы', title: c.title, sub: `${c.lessons.length} урока · ${c.description}`, to: `/courses/${c.id}`, icon: BookOpen, hay: clean(`${c.title} ${c.description}`) });
      for (const l of c.lessons) {
        items.push({ group: 'Уроки', title: l.title, sub: c.title, to: `/courses/${c.id}/${l.id}`, icon: FileText, hay: clean(`${l.title} ${c.title} ${l.body.slice(0, 400)}`) });
      }
    }
    for (const id of TOPIC_IDS) {
      const t = TOPICS[id];
      items.push({ group: 'Темы', title: t.label, sub: 'Анализ ошибок по теме', to: `/analysis?topic=${id}`, icon: Shapes, hay: clean(t.label) });
    }
    for (const t of tests.data ?? []) {
      items.push({ group: 'Тесты', title: t.title, sub: topicMeta(t.topic).label, to: `/tests?topic=${t.topic ?? ''}`, icon: ClipboardList, hay: clean(`${t.title} ${topicMeta(t.topic).label} тест`) });
    }
    return items;
  }, [tests.data]);

  const results = useMemo(() => {
    const terms = clean(q).trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return index.filter((i) => terms.every((t) => i.hay.includes(t))).slice(0, 9);
  }, [q, index]);

  useEffect(() => setActive(0), [q]);

  const go = (item: Item | undefined) => {
    if (!item) return;
    navigate(item.to);
    setOpen(false);
    setQ('');
    input.current?.blur();
  };

  let lastGroup = '';
  return (
    <div className="search" ref={ref}>
      <label className="search-field">
        <Search />
        <input
          ref={input}
          value={q}
          placeholder="Поиск по курсам, темам..."
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === 'Enter') {
              go(results[active]);
            } else if (e.key === 'Escape') {
              setOpen(false);
              input.current?.blur();
            }
          }}
          aria-label="Поиск"
          role="combobox"
          aria-expanded={open && q.length > 0}
        />
        <span className="kbd">Ctrl K</span>
      </label>
      {open && q.trim() && (
        <div className="popover left search-pop" role="listbox">
          {results.length === 0 && <div className="empty small">Ничего не найдено по «{q}»</div>}
          {results.map((r, i) => {
            const head = r.group !== lastGroup ? r.group : null;
            lastGroup = r.group;
            const Icon = r.icon;
            return (
              <div key={r.group + r.to + r.title}>
                {head && <div className="popover-group">{head}</div>}
                <button
                  className={`menu-item${i === active ? ' is-active' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r)}
                  role="option"
                  aria-selected={i === active}
                >
                  <Icon />
                  <span style={{ minWidth: 0 }}>
                    {r.title}
                    {r.sub && <small className="ellipsis">{r.sub}</small>}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
