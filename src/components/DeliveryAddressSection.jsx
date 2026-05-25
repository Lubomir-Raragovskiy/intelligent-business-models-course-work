import React, { useCallback, useEffect, useState } from 'react';
import {
  fetchDeliveryCompanies,
  isDelengineApiAvailable,
  searchDepartments,
  searchSettlements,
  searchStreets,
} from '../services/delengineDelivery';

const DEBOUNCE_MS = 400;
const MIN_QUERY_LEN = 2;

function useDebouncedValue(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function SuggestList({ items, onSelect, emptyText, loading }) {
  if (loading) {
    return <div className="delivery-suggest delivery-suggest-muted">Завантаження…</div>;
  }
  if (!items.length) {
    return emptyText ? (
      <div className="delivery-suggest delivery-suggest-muted">{emptyText}</div>
    ) : null;
  }
  return (
    <ul className="delivery-suggest list-unstyled mb-0" role="listbox">
      {items.map((item) => (
        <li key={item.uuid}>
          <button
            type="button"
            className="delivery-suggest-item"
            role="option"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onSelect(item)}
          >
            {item.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

const DeliveryAddressSection = ({ form, errors, onChange, idToken }) => {
  const apiReady = isDelengineApiAvailable() && Boolean(idToken);

  const [settlementQuery, setSettlementQuery] = useState(form.city || '');
  const [streetQuery, setStreetQuery] = useState(form.street || '');
  const [departmentQuery, setDepartmentQuery] = useState(form.departmentLabel || '');

  const [settlementItems, setSettlementItems] = useState([]);
  const [streetItems, setStreetItems] = useState([]);
  const [departmentItems, setDepartmentItems] = useState([]);
  const [companies, setCompanies] = useState([]);

  const [loadingSettlements, setLoadingSettlements] = useState(false);
  const [loadingStreets, setLoadingStreets] = useState(false);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [apiError, setApiError] = useState('');

  const [showSettlements, setShowSettlements] = useState(false);
  const [showStreets, setShowStreets] = useState(false);
  const [showDepartments, setShowDepartments] = useState(false);

  const debouncedSettlement = useDebouncedValue(settlementQuery, DEBOUNCE_MS);
  const debouncedStreet = useDebouncedValue(streetQuery, DEBOUNCE_MS);
  const debouncedDepartment = useDebouncedValue(departmentQuery, DEBOUNCE_MS);

  const settlementLocked = Boolean(form.settlementUuid);
  const isWarehouse = form.deliveryMode === 'warehouse';

  useEffect(() => {
    setSettlementQuery(form.city || '');
    setStreetQuery(form.street || '');
    setDepartmentQuery(form.departmentLabel || '');
  }, [form.city, form.street, form.departmentLabel]);

  useEffect(() => {
    if (!apiReady || !isWarehouse) return;
    let cancelled = false;

    fetchDeliveryCompanies(idToken)
      .then((data) => {
        if (!cancelled) setCompanies(data.items || []);
      })
      .catch((err) => {
        if (!cancelled) setApiError(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [apiReady, idToken, isWarehouse]);

  useEffect(() => {
    if (!apiReady || !showSettlements || debouncedSettlement.length < MIN_QUERY_LEN) {
      setSettlementItems([]);
      return;
    }

    let cancelled = false;
    setLoadingSettlements(true);
    setApiError('');

    searchSettlements(idToken, debouncedSettlement)
      .then((data) => {
        if (!cancelled) setSettlementItems(data.items || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setSettlementItems([]);
          setApiError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSettlements(false);
      });

    return () => {
      cancelled = true;
    };
  }, [apiReady, idToken, debouncedSettlement, showSettlements]);

  useEffect(() => {
    if (
      !apiReady ||
      isWarehouse ||
      !showStreets ||
      !form.settlementUuid ||
      debouncedStreet.length < MIN_QUERY_LEN
    ) {
      setStreetItems([]);
      return;
    }

    let cancelled = false;
    setLoadingStreets(true);

    searchStreets(idToken, { name: debouncedStreet, settlementUuid: form.settlementUuid })
      .then((data) => {
        if (!cancelled) setStreetItems(data.items || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setStreetItems([]);
          setApiError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingStreets(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    apiReady,
    idToken,
    debouncedStreet,
    showStreets,
    form.settlementUuid,
    isWarehouse,
  ]);

  useEffect(() => {
    if (
      !apiReady ||
      !isWarehouse ||
      !showDepartments ||
      !form.settlementUuid ||
      debouncedDepartment.length < MIN_QUERY_LEN
    ) {
      setDepartmentItems([]);
      return;
    }

    let cancelled = false;
    setLoadingDepartments(true);

    searchDepartments(idToken, {
      settlementUuid: form.settlementUuid,
      companyUuid: form.companyUuid,
      name: debouncedDepartment,
    })
      .then((data) => {
        if (!cancelled) setDepartmentItems(data.items || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setDepartmentItems([]);
          setApiError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDepartments(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    apiReady,
    idToken,
    debouncedDepartment,
    showDepartments,
    form.settlementUuid,
    form.companyUuid,
    isWarehouse,
  ]);

  const clearSettlement = useCallback(() => {
    onChange('settlementUuid', '');
    onChange('region', '');
    onChange('city', '');
    onChange('street', '');
    onChange('streetUuid', '');
    onChange('departmentUuid', '');
    onChange('departmentLabel', '');
    onChange('departmentAddress', '');
    setSettlementQuery('');
    setStreetQuery('');
    setDepartmentQuery('');
  }, [onChange]);

  const selectSettlement = (item) => {
    onChange('settlementUuid', item.uuid);
    onChange('region', item.region || '');
    onChange('city', item.label);
    onChange('street', '');
    onChange('streetUuid', '');
    onChange('departmentUuid', '');
    onChange('departmentLabel', '');
    onChange('departmentAddress', '');
    setSettlementQuery(item.label);
    setStreetQuery('');
    setDepartmentQuery('');
    setShowSettlements(false);
    setApiError('');
  };

  const selectStreet = (item) => {
    onChange('streetUuid', item.uuid);
    onChange('street', item.label);
    setStreetQuery(item.label);
    setShowStreets(false);
  };

  const selectDepartment = (item) => {
    onChange('departmentUuid', item.uuid);
    onChange('departmentLabel', item.label);
    onChange('departmentAddress', item.address || '');
    onChange('companyName', item.company || form.companyName || '');
    if (item.companyUuid && !form.companyUuid) {
      onChange('companyUuid', item.companyUuid);
    }
    setDepartmentQuery(item.label);
    setShowDepartments(false);
  };

  const handleModeChange = (e) => {
    const mode = e.target.value;
    onChange('deliveryMode', mode);
    onChange('street', '');
    onChange('streetUuid', '');
    onChange('building', '');
    onChange('apartment', '');
    onChange('departmentUuid', '');
    onChange('departmentLabel', '');
    onChange('departmentAddress', '');
    setStreetQuery('');
    setDepartmentQuery('');
  };

  if (!apiReady) {
    return (
      <>
        <div className="alert alert-warning small py-2">
          Підказки для адреси недоступні — заповніть поля вручну або спробуйте пізніше після входу в
          обліковий запис.
        </div>
        <div className="mb-2">
          <label className="form-label small mb-0" htmlFor="cityManual">
            Місто *
          </label>
          <input
            id="cityManual"
            className={`form-control form-control-sm${errors.city ? ' is-invalid' : ''}`}
            value={form.city}
            onChange={(e) => onChange('city', e.target.value)}
          />
          {errors.city && <div className="invalid-feedback d-block">{errors.city}</div>}
        </div>
        <div className="row g-2 mb-2">
          <div className="col-8">
            <label className="form-label small mb-0" htmlFor="streetManual">
              Вулиця *
            </label>
            <input
              id="streetManual"
              className={`form-control form-control-sm${errors.street ? ' is-invalid' : ''}`}
              value={form.street}
              onChange={(e) => onChange('street', e.target.value)}
            />
            {errors.street && <div className="invalid-feedback d-block">{errors.street}</div>}
          </div>
          <div className="col-4">
            <label className="form-label small mb-0" htmlFor="buildingManual">
              Будинок *
            </label>
            <input
              id="buildingManual"
              className={`form-control form-control-sm${errors.building ? ' is-invalid' : ''}`}
              value={form.building}
              onChange={(e) => onChange('building', e.target.value)}
            />
            {errors.building && (
              <div className="invalid-feedback d-block">{errors.building}</div>
            )}
          </div>
        </div>
        <div className="row g-2 mb-2">
          <div className="col-6">
            <label className="form-label small mb-0" htmlFor="apartmentManual">
              Квартира
            </label>
            <input
              id="apartmentManual"
              className="form-control form-control-sm"
              value={form.apartment}
              onChange={(e) => onChange('apartment', e.target.value)}
            />
          </div>
          <div className="col-6">
            <label className="form-label small mb-0" htmlFor="postalCodeManual">
              Індекс
            </label>
            <input
              id="postalCodeManual"
              className="form-control form-control-sm"
              value={form.postalCode}
              onChange={(e) => onChange('postalCode', e.target.value)}
            />
          </div>
        </div>
        <div className="mb-0">
          <label className="form-label small mb-0" htmlFor="deliveryNotesManual">
            Коментар для кур&apos;єра
          </label>
          <textarea
            id="deliveryNotesManual"
            className="form-control form-control-sm"
            rows={2}
            value={form.deliveryNotes}
            onChange={(e) => onChange('deliveryNotes', e.target.value)}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <p className="text-muted small mb-2">
        Населені пункти, вулиці та відділення підтягуються з довідника служби доставки Delengine.
      </p>

      {apiError && (
        <div className="alert alert-danger small py-2 mb-2" role="alert">
          {apiError}
        </div>
      )}

      <div className="mb-2">
        <span className="form-label small mb-1 d-block">Спосіб доставки</span>
        <div className="btn-group btn-group-sm w-100" role="group">
          <input
            type="radio"
            className="btn-check"
            name="deliveryMode"
            id="deliveryModeCourier"
            value="courier"
            checked={form.deliveryMode !== 'warehouse'}
            onChange={handleModeChange}
          />
          <label className="btn btn-outline-secondary" htmlFor="deliveryModeCourier">
            Кур&apos;єр (адреса)
          </label>
          <input
            type="radio"
            className="btn-check"
            name="deliveryMode"
            id="deliveryModeWarehouse"
            value="warehouse"
            checked={form.deliveryMode === 'warehouse'}
            onChange={handleModeChange}
          />
          <label className="btn btn-outline-secondary" htmlFor="deliveryModeWarehouse">
            Відділення / поштомат
          </label>
        </div>
      </div>

      {isWarehouse && companies.length > 0 && (
        <div className="mb-2">
          <label className="form-label small mb-0" htmlFor="companyUuid">
            Оператор доставки
          </label>
          <select
            id="companyUuid"
            name="companyUuid"
            className="form-select form-select-sm"
            value={form.companyUuid || ''}
            onChange={(e) => {
              const company = companies.find((c) => c.uuid === e.target.value);
              onChange('companyUuid', e.target.value);
              onChange('companyCode', company?.code || '');
              onChange('companyName', company?.name || '');
              onChange('departmentUuid', '');
              onChange('departmentLabel', '');
              onChange('departmentAddress', '');
              setDepartmentQuery('');
            }}
          >
            <option value="">Усі оператори</option>
            {companies.map((c) => (
              <option key={c.uuid} value={c.uuid}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="mb-2 delivery-field-wrap">
        <label className="form-label small mb-0" htmlFor="settlementSearch">
          Населений пункт *
        </label>
        <div className="input-group input-group-sm">
          <input
            id="settlementSearch"
            type="text"
            className={`form-control${errors.city ? ' is-invalid' : ''}`}
            value={settlementQuery}
            autoComplete="off"
            placeholder="Почніть вводити назву (мін. 2 символи)"
            onChange={(e) => {
              setSettlementQuery(e.target.value);
              onChange('city', e.target.value);
              if (settlementLocked) {
                onChange('settlementUuid', '');
                onChange('region', '');
              }
              setShowSettlements(true);
            }}
            onFocus={() => setShowSettlements(true)}
            onBlur={() => setTimeout(() => setShowSettlements(false), 180)}
          />
          {settlementLocked && (
            <button
              type="button"
              className="btn btn-outline-secondary"
              title="Змінити населений пункт"
              onClick={clearSettlement}
            >
              ×
            </button>
          )}
        </div>
        {errors.city && <div className="invalid-feedback d-block">{errors.city}</div>}
        {showSettlements && debouncedSettlement.length >= MIN_QUERY_LEN && (
          <SuggestList
            items={settlementItems}
            loading={loadingSettlements}
            onSelect={selectSettlement}
            emptyText="Нічого не знайдено. Спробуйте інший запит."
          />
        )}
      </div>

      {!isWarehouse && form.settlementUuid && (
        <>
          <div className="mb-2 delivery-field-wrap">
            <label className="form-label small mb-0" htmlFor="streetSearch">
              Вулиця *
            </label>
            <input
              id="streetSearch"
              type="text"
              className={`form-control form-control-sm${errors.street ? ' is-invalid' : ''}`}
              value={streetQuery}
              autoComplete="off"
              placeholder="Пошук вулиці Delengine або введіть вручну"
              onChange={(e) => {
                setStreetQuery(e.target.value);
                onChange('street', e.target.value);
                onChange('streetUuid', '');
                setShowStreets(true);
              }}
              onFocus={() => setShowStreets(true)}
              onBlur={() => setTimeout(() => setShowStreets(false), 180)}
            />
            {errors.street && <div className="invalid-feedback d-block">{errors.street}</div>}
            {showStreets && debouncedStreet.length >= MIN_QUERY_LEN && (
              <SuggestList
                items={streetItems}
                loading={loadingStreets}
                onSelect={selectStreet}
                emptyText="Вулицю не знайдено — можна залишити введений текст."
              />
            )}
          </div>
          <div className="row g-2 mb-2">
            <div className="col-6">
              <label className="form-label small mb-0" htmlFor="building">
                Будинок *
              </label>
              <input
                id="building"
                name="building"
                className={`form-control form-control-sm${errors.building ? ' is-invalid' : ''}`}
                value={form.building}
                onChange={(e) => onChange('building', e.target.value)}
              />
              {errors.building && (
                <div className="invalid-feedback">{errors.building}</div>
              )}
            </div>
            <div className="col-6">
              <label className="form-label small mb-0" htmlFor="apartment">
                Квартира
              </label>
              <input
                id="apartment"
                name="apartment"
                className="form-control form-control-sm"
                value={form.apartment}
                onChange={(e) => onChange('apartment', e.target.value)}
              />
            </div>
          </div>
        </>
      )}

      {isWarehouse && form.settlementUuid && (
        <div className="mb-2 delivery-field-wrap">
          <label className="form-label small mb-0" htmlFor="departmentSearch">
            Відділення / поштомат *
          </label>
          <input
            id="departmentSearch"
            type="text"
            className={`form-control form-control-sm${
              errors.departmentLabel ? ' is-invalid' : ''
            }`}
            value={departmentQuery}
            autoComplete="off"
            placeholder="Номер або адреса відділення (мін. 2 символи)"
            onChange={(e) => {
              setDepartmentQuery(e.target.value);
              onChange('departmentLabel', e.target.value);
              onChange('departmentUuid', '');
              onChange('departmentAddress', '');
              setShowDepartments(true);
            }}
            onFocus={() => setShowDepartments(true)}
            onBlur={() => setTimeout(() => setShowDepartments(false), 180)}
          />
          {errors.departmentLabel && (
            <div className="invalid-feedback d-block">{errors.departmentLabel}</div>
          )}
          {showDepartments && debouncedDepartment.length >= MIN_QUERY_LEN && (
            <SuggestList
              items={departmentItems}
              loading={loadingDepartments}
              onSelect={selectDepartment}
              emptyText="Відділення не знайдено."
            />
          )}
        </div>
      )}

      <div className="row g-2 mb-2">
        <div className={isWarehouse ? 'col-12' : 'col-6'}>
          <label className="form-label small mb-0" htmlFor="postalCode">
            Індекс
          </label>
          <input
            id="postalCode"
            name="postalCode"
            className="form-control form-control-sm"
            value={form.postalCode}
            onChange={(e) => onChange('postalCode', e.target.value)}
          />
        </div>
      </div>

      <div className="mb-0">
        <label className="form-label small mb-0" htmlFor="deliveryNotes">
          Коментар для кур&apos;єра
        </label>
        <textarea
          id="deliveryNotes"
          name="deliveryNotes"
          className="form-control form-control-sm"
          rows={2}
          value={form.deliveryNotes}
          onChange={(e) => onChange('deliveryNotes', e.target.value)}
        />
      </div>
    </>
  );
};

export default DeliveryAddressSection;
