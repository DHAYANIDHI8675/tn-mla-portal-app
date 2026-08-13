import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useLanguage } from '../i18n/LanguageContext.jsx';

function normalizeOption(option) {
  if (typeof option === 'string') {
    return { value: option, label: option, meta: '', keywords: option };
  }
  return {
    value: String(option.value),
    label: option.label,
    meta: option.meta || '',
    keywords: option.keywords || '',
  };
}

export default function SearchableSelect({
  id,
  value = '',
  onChange,
  options,
  placeholder,
  emptyOptionLabel = '',
  disabled = false,
  dark = false,
  className = '',
  ariaLabel,
}) {
  const { t } = useLanguage();
  const rootRef = useRef(null);
  const searchRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const normalizedOptions = useMemo(() => options.map(normalizeOption), [options]);
  const selected = useMemo(
    () => normalizedOptions.find((option) => option.value === String(value)) || null,
    [normalizedOptions, value],
  );
  const filteredOptions = useMemo(() => {
    const wanted = query.trim().toLocaleLowerCase();
    if (!wanted) return normalizedOptions;
    return normalizedOptions.filter((option) => (
      `${option.label} ${option.meta} ${option.keywords}`.toLocaleLowerCase().includes(wanted)
    ));
  }, [normalizedOptions, query]);

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    window.requestAnimationFrame(() => searchRef.current?.focus());
  }, [open]);

  function choose(nextValue) {
    onChange(nextValue);
    setOpen(false);
    setQuery('');
  }

  return (
    <div className={`searchable-select${dark ? ' is-dark' : ''}${open ? ' is-open' : ''}${className ? ` ${className}` : ''}`} ref={rootRef}>
      <button
        id={id}
        className="searchable-select-trigger"
        type="button"
        aria-label={ariaLabel || placeholder}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={selected ? '' : 'searchable-select-placeholder'}>{selected?.label || placeholder}</span>
        <span className="searchable-select-chevron" aria-hidden="true">⌄</span>
      </button>

      {open && (
        <div className="searchable-select-menu">
          <div className="searchable-select-search">
            <span aria-hidden="true">⌕</span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder={t('select.searchOptions')}
              aria-label={t('select.searchOptions')}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setOpen(false);
                if (event.key === 'Enter') {
                  event.preventDefault();
                  if (filteredOptions.length === 1) choose(filteredOptions[0].value);
                }
              }}
            />
          </div>
          <div className="searchable-select-options" role="listbox" aria-labelledby={id}>
            {emptyOptionLabel && (
              <button
                type="button"
                role="option"
                aria-selected={!value}
                className={`searchable-select-option is-all${!value ? ' is-selected' : ''}`}
                onClick={() => choose('')}
              >
                <span>{emptyOptionLabel}</span>
              </button>
            )}
            {filteredOptions.map((option) => (
              <button
                type="button"
                role="option"
                aria-selected={option.value === String(value)}
                className={`searchable-select-option${option.value === String(value) ? ' is-selected' : ''}`}
                key={option.value}
                onClick={() => choose(option.value)}
              >
                <span>{option.label}</span>
                {option.meta && <small>{option.meta}</small>}
              </button>
            ))}
            {filteredOptions.length === 0 && <p className="searchable-select-empty">{t('select.noOptions')}</p>}
          </div>
          <div className="searchable-select-count">
            {t('select.optionsShown', { shown: filteredOptions.length, total: normalizedOptions.length })}
          </div>
        </div>
      )}
    </div>
  );
}

SearchableSelect.propTypes = {
  id: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
  options: PropTypes.arrayOf(PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.shape({
      value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      label: PropTypes.string.isRequired,
      meta: PropTypes.string,
      keywords: PropTypes.string,
    }),
  ])).isRequired,
  placeholder: PropTypes.string.isRequired,
  emptyOptionLabel: PropTypes.string,
  disabled: PropTypes.bool,
  dark: PropTypes.bool,
  className: PropTypes.string,
  ariaLabel: PropTypes.string,
};
