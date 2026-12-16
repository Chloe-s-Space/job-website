import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  ChartColumn,
  Check,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Compass,
  FileText,
  Info,
  RotateCcw,
  Search,
  SquareKanban,
  X,
} from 'lucide-react';

const CHECKLIST_STORAGE_KEY = 'autumn-express-interview-checklist-v1';

function loadChecklist() {
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveChecklist(state) {
  try {
    window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 隐私模式或存储受限时忽略写入
  }
}

function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function matchesCompanyQuery(company, normalized) {
  if (!normalized) return false;
  if (company.name.toLowerCase().includes(normalized)) return true;
  if (company.id.toLowerCase().includes(normalized)) return true;
  return (company.aliases || []).some((alias) => alias.toLowerCase().includes(normalized));
}

function matchesRecordQuery(company, record, normalized) {
  if (!normalized) return true;
  if (matchesCompanyQuery(company, normalized)) return true;
  const fields = [
    company.industry,
    company.preference,
    record.role,
    record.roleFamily,
    record.round,
    record.batch,
    record.format,
    record.summary,
    ...(record.questions || []),
    ...(record.tips || []),
  ];
  return fields.some((item) => String(item || '').toLowerCase().includes(normalized));
}

function normalizeRoundGroup(round) {
  const text = String(round || '');
  if (text.includes('群面') || text.includes('无领导')) return '群面 / 无领导';
  if (text.includes('二面') || text.includes('复试')) return '二面 / 复试';
  if (text.includes('一面') || text.includes('初面') || text.includes('初试') || text.includes('VI') || text.includes('机试') || text.includes('笔试') || text.includes('专业')) return '初试 / 一面 / 笔试';
  if (text.includes('HR') || text.includes('终面') || text.includes('Par') || text.includes('M 面') || text.includes('主管') || text.includes('综合')) return '终面 / HR / 主管';
  return '综合轮次';
}

/**
 * Accessible capsule filter dropdown that avoids native select arrow/alignment quirks.
 */
function FilterDropdown({ label, placeholder, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const currentLabel = value || placeholder;

  return (
    <div className="iv-filter-menu" ref={rootRef}>
      <button
        type="button"
        className={value ? 'iv-filter-trigger is-set' : 'iv-filter-trigger'}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>{currentLabel}</span>
        <ChevronDown size={15} className={open ? 'iv-filter-caret is-open' : 'iv-filter-caret'} aria-hidden="true" />
      </button>
      {open && (
        <div className="iv-filter-popover" role="listbox" aria-label={label}>
          <button
            type="button"
            role="option"
            aria-selected={!value}
            className={!value ? 'iv-filter-option is-selected' : 'iv-filter-option'}
            onClick={() => { onChange(''); setOpen(false); }}
          >
            <span>{placeholder}</span>
            {!value && <Check size={14} aria-hidden="true" />}
          </button>
          {options.map((item) => {
            const selected = value === item;
            return (
              <button
                key={item}
                type="button"
                role="option"
                aria-selected={selected}
                className={selected ? 'iv-filter-option is-selected' : 'iv-filter-option'}
                onClick={() => { onChange(item); setOpen(false); }}
              >
                <span>{item}</span>
                {selected && <Check size={14} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function InterviewsApp() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [checklist, setChecklist] = useState(loadChecklist);
  const [activeRoleId, setActiveRoleId] = useState('');
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [industry, setIndustry] = useState('');
  const [roleFamily, setRoleFamily] = useState('');
  const [roundGroup, setRoundGroup] = useState('');
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [highlightedCompanyId, setHighlightedCompanyId] = useState('');
  const [jumpRequest, setJumpRequest] = useState({ id: '', seq: 0 });

  const searchWrapRef = useRef(null);
  const highlightTimerRef = useRef(null);

  const base = import.meta.env.BASE_URL;

  useEffect(() => {
    fetch(`${base}interviews.json`)
      .then((res) => { if (!res.ok) throw new Error('load failed'); return res.json(); })
      .then((payload) => {
        if (!payload?.companies?.length) throw new Error('invalid payload');
        setData(payload);
        setActiveRoleId(payload.roleGuides?.[0]?.id || '');
        const target = new URLSearchParams(window.location.search).get('company');
        if (target && payload.companies.some((item) => item.id === target)) {
          setJumpRequest((prev) => ({ id: target, seq: prev.seq + 1 }));
        }
      })
      .catch(() => setFailed(true));
  }, [base]);

  useEffect(() => {
    const onPointerDown = (event) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const totalChecklistItems = useMemo(() => {
    if (!data?.prepOutline) return 0;
    return data.prepOutline.reduce((sum, note) => sum + note.items.length, 0);
  }, [data]);

  const completedCount = useMemo(() => {
    if (!data?.prepOutline) return 0;
    let count = 0;
    for (const note of data.prepOutline) {
      for (const item of note.items) {
        if (checklist[`${note.id}:${item.id}`]) count += 1;
      }
    }
    return count;
  }, [checklist, data]);

  const toggleChecklistItem = (noteId, itemId) => {
    const key = `${noteId}:${itemId}`;
    setChecklist((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next[key]) delete next[key];
      saveChecklist(next);
      return next;
    });
  };

  const resetChecklist = () => {
    setChecklist({});
    saveChecklist({});
  };

  const activeRole = useMemo(() => {
    if (!data?.roleGuides?.length) return null;
    return data.roleGuides.find((guide) => guide.id === activeRoleId) || data.roleGuides[0];
  }, [data, activeRoleId]);

  const industries = useMemo(() => {
    if (!data?.companies) return [];
    return [...new Set(data.companies.map((c) => c.industry))];
  }, [data]);

  const roleFamilies = useMemo(() => {
    if (!data?.roleGuides) return [];
    return data.roleGuides.map((guide) => guide.name);
  }, [data]);

  const roundGroups = ['初试 / 一面 / 笔试', '二面 / 复试', '终面 / HR / 主管', '群面 / 无领导'];

  const totalRecordCount = useMemo(() => {
    if (!data?.companies) return 0;
    return data.companies.reduce((sum, c) => sum + c.records.length, 0);
  }, [data]);

  const companySuggestions = useMemo(() => {
    if (!data?.companies) return [];
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];
    return data.companies
      .filter((company) => matchesCompanyQuery(company, normalized))
      .slice(0, 8);
  }, [data, query]);

  const filteredCompanies = useMemo(() => {
    if (!data?.companies) return [];
    const normalized = query.trim().toLowerCase();
    return data.companies
      .filter((company) => !industry || company.industry === industry)
      .map((company) => {
        const matchedRecords = company.records.filter((record) => {
          if (roleFamily && record.roleFamily !== roleFamily) return false;
          if (roundGroup && normalizeRoundGroup(record.round) !== roundGroup) return false;
          return matchesRecordQuery(company, record, normalized);
        });
        return matchedRecords.length ? { ...company, visibleRecords: matchedRecords } : null;
      })
      .filter(Boolean);
  }, [data, industry, roleFamily, roundGroup, query]);

  const visibleRecordIds = useMemo(() => {
    const ids = [];
    for (const company of filteredCompanies) {
      for (const record of company.visibleRecords) ids.push(record.id);
    }
    return ids;
  }, [filteredCompanies]);

  const scrollToCompany = (companyId) => {
    if (!companyId) return;
    setDropdownOpen(false);
    // 确保目标公司不会因为当前筛选条件被藏起来
    const targetCompany = data?.companies?.find((item) => item.id === companyId);
    if (targetCompany) {
      if (industry && targetCompany.industry !== industry) setIndustry('');
      if (roleFamily && !targetCompany.records.some((r) => r.roleFamily === roleFamily)) setRoleFamily('');
      if (roundGroup && !targetCompany.records.some((r) => normalizeRoundGroup(r.round) === roundGroup)) setRoundGroup('');
      if (query.trim() && !matchesCompanyQuery(targetCompany, query.trim().toLowerCase())) setQuery('');
    }
    setJumpRequest((prev) => ({ id: companyId, seq: prev.seq + 1 }));

    const url = new URL(window.location.href);
    url.searchParams.set('company', companyId);
    window.history.replaceState(null, '', `${url.pathname}${url.search}`);
  };

  useEffect(() => {
    const targetId = jumpRequest.id;
    if (!targetId) return;
    const existsInView = filteredCompanies.some((c) => c.id === targetId);
    if (!existsInView) return;

    const frame = window.requestAnimationFrame(() => {
      const node = document.getElementById(`company-${targetId}`);
      if (!node) return;
      setJumpRequest((prev) => (prev.id === targetId ? { id: '', seq: prev.seq } : prev));
      node.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      setHighlightedCompanyId(targetId);
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = window.setTimeout(() => setHighlightedCompanyId(''), 2600);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [filteredCompanies, jumpRequest]);

  const toggleRecord = (recordId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(recordId)) next.delete(recordId);
      else next.add(recordId);
      return next;
    });
  };

  const allVisibleExpanded = visibleRecordIds.length > 0 && visibleRecordIds.every((id) => expandedIds.has(id));

  const toggleAllVisible = () => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleExpanded) {
        for (const id of visibleRecordIds) next.delete(id);
      } else {
        for (const id of visibleRecordIds) next.add(id);
      }
      return next;
    });
  };

  const hasFilters = Boolean(query.trim() || industry || roleFamily || roundGroup);

  const clearFilters = () => {
    setQuery('');
    setIndustry('');
    setRoleFamily('');
    setRoundGroup('');
    const url = new URL(window.location.href);
    url.searchParams.delete('company');
    window.history.replaceState(null, '', `${url.pathname}${url.search}`);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === 'Enter' && companySuggestions.length > 0) {
      event.preventDefault();
      scrollToCompany(companySuggestions[0].id);
    }
    if (event.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  return (
    <div className="iv-page">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href={base} aria-label="秋招信库首页">
            <span className="brand-seal" aria-hidden="true">秋</span>
            <span className="brand-name">秋招信库</span>
          </a>
          <span className="page-name">面试经验</span>
          <nav className="topbar-nav" aria-label="站内工具">
            <a href={base}><ArrowLeft size={16} aria-hidden="true" /><span>岗位库</span></a>
            <a href={`${base}insights/`}><ChartColumn size={16} aria-hidden="true" /><span>数据洞察</span></a>
            <a href={`${base}resume/`}><FileText size={16} aria-hidden="true" /><span>简历生成器</span></a>
            <a href={`${base}?tab=saved#local-board-guide`}><SquareKanban size={16} aria-hidden="true" /><span>本地看板</span></a>
          </nav>
        </div>
      </header>

      <main className="iv-workspace">
        <section className="iv-opener" aria-labelledby="iv-title">
          <div className="iv-opener-body">
            <h1 id="iv-title">登车前的行囊</h1>
            <p className="iv-standfirst">
              {data
                ? <>先把通用的面试准备过一遍，再按公司翻开真题记录。这一册收了 <span className="num">{data.companies.length}</span> 家企业、<span className="num">{totalRecordCount}</span> 篇面经，点开一条就能拿来热身。</>
                : failed
                  ? '面经手账暂时没拿出来，可能是网络慢了一点，刷新一下试试？'
                  : '正在翻开登车前的面经手账。'}
            </p>
            {data && (
              <p className="iv-notice-line">
                <Info size={15} aria-hidden="true" />
                <span>
                  {data.disclaimer.short}
                  {' '}
                  <a href={data.disclaimer.issueUrl} target="_blank" rel="noreferrer">GitHub Issues</a>
                </span>
              </p>
            )}
          </div>

          <div className="iv-search-wrap" ref={searchWrapRef}>
            <label className="search-box iv-search-box">
              <Search size={18} aria-hidden="true" />
              <span className="sr-only">搜索公司名直达面经，或搜岗位与考点关键词</span>
              <input
                value={query}
                onFocus={() => setDropdownOpen(true)}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setDropdownOpen(true);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="搜公司名直达，或搜岗位与考点"
                aria-autocomplete="list"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => { setQuery(''); setDropdownOpen(false); }}
                  aria-label="清空搜索"
                >
                  <X size={15} />
                </button>
              )}
            </label>
            {dropdownOpen && companySuggestions.length > 0 && (
              <div className="iv-suggest" role="listbox" aria-label="直达对应公司手账">
                <div className="iv-suggest-head">点击或按回车定位到对应公司手账</div>
                {companySuggestions.map((company) => (
                  <button
                    key={company.id}
                    type="button"
                    role="option"
                    aria-selected={highlightedCompanyId === company.id}
                    className="iv-suggest-item"
                    onClick={() => scrollToCompany(company.id)}
                  >
                    <strong>{company.name}</strong>
                    <span>{company.industry} · <span className="num">{company.records.length}</span> 篇</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {data && (
          <>
            {/* 第一层：通用准备总纲大便签 */}
            <section className="iv-section" aria-labelledby="outline-heading">
              <div className="iv-section-head">
                <div>
                  <h2 id="outline-heading">面试前通用准备总纲</h2>
                  <p className="note">先把这五张大便签核对一遍，简历、自我介绍和常见情景题就有了底；勾选进度保存在当前浏览器里。</p>
                </div>
                <div className="iv-outline-meta">
                  <span className="iv-progress-pill num">已完成 {completedCount} / {totalChecklistItems} 项</span>
                  {completedCount > 0 && (
                    <button type="button" className="iv-reset-check" onClick={resetChecklist}>
                      <RotateCcw size={14} aria-hidden="true" />
                      <span>重置勾选</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="iv-sticky-grid">
                {data.prepOutline.map((note) => (
                  <article key={note.id} className={`iv-sticky tone-${note.tone || 'sticky'}`}>
                    <span className="iv-tape" aria-hidden="true" />
                    <header className="iv-sticky-head">
                      <h3>{note.title}</h3>
                      <p>{note.subtitle}</p>
                    </header>
                    <ul className="iv-check-list">
                      {note.items.map((item) => {
                        const checked = Boolean(checklist[`${note.id}:${item.id}`]);
                        return (
                          <li key={item.id} className={checked ? 'is-checked' : ''}>
                            <label>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleChecklistItem(note.id, item.id)}
                              />
                              <span className="iv-box" aria-hidden="true">
                                {checked && <Check size={12} strokeWidth={3} />}
                              </span>
                              <span className="iv-check-copy">
                                <strong>{item.label}</strong>
                                <small>{item.hint}</small>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </article>
                ))}
              </div>
            </section>

            {/* 第二层：分岗位通用手账本 */}
            <section className="iv-section" aria-labelledby="role-guide-heading">
              <div className="iv-section-head">
                <div>
                  <h2 id="role-guide-heading">各方向通用手账本</h2>
                  <p className="note">不同岗位的考察重心和追问逻辑差得很远，按自己投递的方向切到对应那一页。</p>
                </div>
              </div>

              <div className="iv-notebook-shell">
                <div className="iv-notebook-tabs" role="tablist" aria-label="岗位通用方向">
                  {data.roleGuides.map((guide) => {
                    const selected = activeRole?.id === guide.id;
                    return (
                      <button
                        key={guide.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-controls={`role-panel-${guide.id}`}
                        id={`role-tab-${guide.id}`}
                        className={selected ? 'iv-notebook-tab is-active' : 'iv-notebook-tab'}
                        onClick={() => setActiveRoleId(guide.id)}
                      >
                        {guide.name}
                      </button>
                    );
                  })}
                </div>

                {activeRole && (
                  <div
                    className="iv-notebook-sheet"
                    role="tabpanel"
                    id={`role-panel-${activeRole.id}`}
                    aria-labelledby={`role-tab-${activeRole.id}`}
                  >
                    <div className="iv-notebook-intro">
                      <h3>{activeRole.name}通用考点</h3>
                      <p>{activeRole.tagline}</p>
                    </div>
                    <div className="iv-notebook-cols">
                      <div className="iv-notebook-block">
                        <h4>面试官重点看什么</h4>
                        <ul>
                          {activeRole.focus.map((line, index) => <li key={index}>{line}</li>)}
                        </ul>
                      </div>
                      <div className="iv-notebook-block">
                        <h4>通用高频追问</h4>
                        <ul>
                          {activeRole.questions.map((line, index) => <li key={index}>{line}</li>)}
                        </ul>
                      </div>
                      <div className="iv-notebook-block is-tips">
                        <h4>临场备考建议</h4>
                        <ul>
                          {activeRole.tips.map((line, index) => <li key={index}>{line}</li>)}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 第三层：各公司专属面经手账（默认折叠，筛选与直达） */}
            <section className="iv-section" aria-labelledby="companies-heading">
              <div className="iv-section-head">
                <div>
                  <h2 id="companies-heading">各公司面经手账</h2>
                  <p className="note">先看每家企业的面试习惯与画风，再点开具体面经条看真题和提醒。</p>
                </div>
                <div className="iv-company-summary num">
                  显示 {filteredCompanies.length} 家企业 · {visibleRecordIds.length} 篇面经
                </div>
              </div>

              <div className="iv-toolbar">
                <div className="iv-filter-row">
                  <FilterDropdown
                    label="按行业筛选"
                    placeholder="全部行业"
                    value={industry}
                    options={industries}
                    onChange={setIndustry}
                  />
                  <FilterDropdown
                    label="按岗位方向筛选"
                    placeholder="全部岗位方向"
                    value={roleFamily}
                    options={roleFamilies}
                    onChange={setRoleFamily}
                  />
                  <FilterDropdown
                    label="按面试轮次筛选"
                    placeholder="全部面试轮次"
                    value={roundGroup}
                    options={roundGroups}
                    onChange={setRoundGroup}
                  />
                </div>

                <div className="iv-tool-actions">
                  {visibleRecordIds.length > 0 && (
                    <button type="button" className="iv-tool-btn" onClick={toggleAllVisible}>
                      {allVisibleExpanded ? <ChevronsDownUp size={15} aria-hidden="true" /> : <ChevronsUpDown size={15} aria-hidden="true" />}
                      <span>{allVisibleExpanded ? '全部收起' : '全部展开'}</span>
                    </button>
                  )}
                  {hasFilters && (
                    <button type="button" className="iv-tool-btn is-clear" onClick={clearFilters}>
                      <RotateCcw size={14} aria-hidden="true" />
                      <span>清空条件</span>
                    </button>
                  )}
                </div>
              </div>

              {filteredCompanies.length === 0 ? (
                <div className="iv-empty">
                  <BookOpenCheck size={28} aria-hidden="true" />
                  <h3>这一组条件下面暂时没有对应的面经</h3>
                  <p className="note">可以放宽行业、轮次或关键词再找找，或者切回上面看“各方向通用手账本”。</p>
                  {hasFilters && (
                    <button type="button" className="button-secondary" onClick={clearFilters}>
                      查看全部 {data.companies.length} 家企业
                    </button>
                  )}
                </div>
              ) : (
                <div className="iv-company-list">
                  {filteredCompanies.map((company) => (
                    <article
                      key={company.id}
                      id={`company-${company.id}`}
                      className={highlightedCompanyId === company.id ? 'iv-company-book is-highlighted' : 'iv-company-book'}
                    >
                      <header className="iv-company-head">
                        <div className="iv-company-title-row">
                          <h3>{company.name}</h3>
                          <span className="iv-company-meta">
                            {company.industry} · <span className="num">{company.visibleRecords.length}</span> 篇面经
                          </span>
                        </div>
                        <div className="iv-preference-slip">
                          <Compass size={16} aria-hidden="true" />
                          <div>
                            <strong>面试偏好与画风：</strong>
                            <span>{company.preference}</span>
                          </div>
                        </div>
                      </header>

                      <div className="iv-record-list">
                        {company.visibleRecords.map((record) => {
                          const isOpen = expandedIds.has(record.id);
                          const panelId = `record-body-${record.id}`;
                          return (
                            <div key={record.id} className={isOpen ? 'iv-record is-open' : 'iv-record'}>
                              <button
                                type="button"
                                className="iv-record-trigger"
                                aria-expanded={isOpen}
                                aria-controls={panelId}
                                onClick={() => toggleRecord(record.id)}
                              >
                                <span className="iv-record-main">
                                  <span className="iv-record-role">{record.role}</span>
                                  <span className="iv-record-sub">
                                    {record.roleFamily} · {record.round} · {record.batch} · {record.format}
                                  </span>
                                </span>
                                <ChevronDown size={18} className="iv-chevron" aria-hidden="true" />
                              </button>

                              {isOpen && (
                                <div className="iv-record-body" id={panelId}>
                                  <p className="iv-record-summary">{record.summary}</p>
                                  <div className="iv-record-cols">
                                    <div>
                                      <h4>高频问题与考察点</h4>
                                      <ol>
                                        {record.questions.map((q, idx) => <li key={idx}>{q}</li>)}
                                      </ol>
                                    </div>
                                    <div>
                                      <h4>实战准备提示</h4>
                                      <ul>
                                        {record.tips.map((tip, idx) => <li key={idx}>{tip}</li>)}
                                      </ul>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="iv-footer">
        <p>
          <strong>来源与免责声明</strong>
          {data?.disclaimer?.full || '本站面经均整理改写自互联网公开资料，仅供求职者无偿交流学习；如涉及侵权，请通过 GitHub Issues（Chloe-s-Space/job-website）联系，核实后第一时间删除。'}
        </p>
        <p>
          <strong>反馈与下架渠道</strong>
          <a href={data?.disclaimer?.issueUrl || 'https://github.com/Chloe-s-Space/job-website/issues'} target="_blank" rel="noreferrer">
            前往 Chloe-s-Space/job-website GitHub Issues 提交联系或补充面经
          </a>
          {data?.updatedAt && <> · 最近整理于 <span className="num">{data.updatedAt}</span></>}
        </p>
      </footer>
    </div>
  );
}
