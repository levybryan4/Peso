import React, { useState, useRef } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Trash2,
  Bell,
  FileSpreadsheet,
  Palette,
  Coins,
} from 'lucide-react';
import { CURRENCY_CATALOG, getCurrencyInfo, suggestExchangeRate } from '../utils/currency';
import {
  isNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
  sendBrowserNotification,
} from '../utils/notifications';

const THEME_OPTIONS = [
  { id: 'obsidian', name: 'Obsidian Wealth', sub: 'Oscuro premium', dot: '#10b981', bg: '#0b0e14' },
  { id: 'editorial', name: 'Editorial Calm', sub: 'Claro minimalista', dot: '#2563eb', bg: '#f7f7f5' },
  { id: 'botanical', name: 'Botanical Sage', sub: 'Bosque y oro', dot: '#c6922d', bg: '#132a23' },
];

export default function SettingsModal({
  settings,
  onUpdateSettings,
  onExportJSON,
  onExportTransactionsCSV,
  onExportDebtsCSV,
  onExportSavingsCSV,
  onExportReceivablesCSV,
  onImportJSON,
  onLoadSample,
  onClearAll,
  onClose,
}) {
  const [local, setLocal] = useState({ ...settings });
  const [importError, setImportError] = useState('');
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());
  const fileInputRef = useRef(null);

  const handlePrimaryChange = (code) => {
    let nextSec = local.secondaryCurrency;
    if (code === nextSec) {
      nextSec = code === 'USD' ? 'EUR' : 'USD';
    }
    const nextRate = suggestExchangeRate(code, nextSec);
    setLocal((prev) => ({
      ...prev,
      primaryCurrency: code,
      secondaryCurrency: nextSec,
      exchangeRate: nextRate,
    }));
  };

  const handleSecondaryChange = (code) => {
    const nextRate = suggestExchangeRate(local.primaryCurrency, code);
    setLocal((prev) => ({
      ...prev,
      secondaryCurrency: code,
      exchangeRate: nextRate,
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    const rate = parseFloat(local.exchangeRate);
    onUpdateSettings({
      ...local,
      exchangeRate: rate > 0 ? rate : 1,
      displayMode: local.currencyCount === 1 ? 'PRIMARY' : local.displayMode,
    });
    onClose();
  };

  const handleEnableNotifications = async () => {
    const perm = await requestNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      setLocal((prev) => ({ ...prev, notificationsEnabled: true }));
      onUpdateSettings({ notificationsEnabled: true });
      sendBrowserNotification(
        'MiFinanza — Notificaciones activadas',
        'Te avisaremos cuando tengas pagos de tarjetas o préstamos próximos a vencer.'
      );
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object') throw new Error('Archivo inválido');
        onImportJSON(parsed);
        setImportError('');
        onClose();
      } catch {
        setImportError('El archivo no es un respaldo JSON válido de MiFinanza.');
      }
    };
    reader.readAsText(file);
  };

  const c1 = getCurrencyInfo(local.primaryCurrency);
  const c2 = getCurrencyInfo(local.secondaryCurrency);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Ajustes, Monedas, Temas y Respaldo</h3>
          <button className="btn-icon" onClick={onClose}>✕</button>
        </div>

        <form className="form-grid" onSubmit={handleSave}>
          {/* 1. Apariencia / 3 Temas */}
          <div className="field">
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Palette size={14} /> Estilo visual y paleta de colores
            </label>
            <div className="grid-3" style={{ gap: 8 }}>
              {THEME_OPTIONS.map((t) => {
                const active = local.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setLocal((prev) => ({ ...prev, theme: t.id }));
                      onUpdateSettings({ theme: t.id });
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '10px 11px',
                      borderRadius: 10,
                      border: active ? '2px solid var(--primary)' : '1px solid var(--border)',
                      background: 'var(--surface-subtle)',
                      color: 'var(--text)',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.82rem' }}>
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: '50%',
                          background: t.bg,
                          border: `3px solid ${t.dot}`,
                          flexShrink: 0,
                        }}
                      />
                      {t.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>{t.sub}</div>
                  </button>
                );
              })}
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.82rem',
                color: 'var(--text)',
                marginTop: 8,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={local.showQuotes !== false}
                onChange={(e) => {
                  const val = e.target.checked;
                  setLocal((prev) => ({ ...prev, showQuotes: val }));
                  onUpdateSettings({ showQuotes: val });
                }}
              />
              Mostrar frase financiera inspiradora en la pantalla principal
            </label>
          </div>

          {/* 2. Monedas flexibles (1 o 2 monedas) */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Coins size={15} /> Configuración de Moneda (cualquier país)
            </div>

            <div className="segmented" style={{ width: '100%' }}>
              <button
                type="button"
                style={{ flex: 1 }}
                className={local.currencyCount === 1 ? 'active' : ''}
                onClick={() => setLocal((prev) => ({ ...prev, currencyCount: 1 }))}
              >
                1 sola moneda
              </button>
              <button
                type="button"
                style={{ flex: 1 }}
                className={local.currencyCount === 2 ? 'active' : ''}
                onClick={() => setLocal((prev) => ({ ...prev, currencyCount: 2 }))}
              >
                2 monedas (bimonetario)
              </button>
            </div>

            <div className={local.currencyCount === 2 ? 'form-row' : ''}>
              <div className="field">
                <label>Moneda principal</label>
                <select
                  className="select"
                  value={local.primaryCurrency}
                  onChange={(e) => handlePrimaryChange(e.target.value)}
                >
                  {CURRENCY_CATALOG.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol}) — {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {local.currencyCount === 2 && (
                <div className="field">
                  <label>Segunda moneda</label>
                  <select
                    className="select"
                    value={local.secondaryCurrency}
                    onChange={(e) => handleSecondaryChange(e.target.value)}
                  >
                    {CURRENCY_CATALOG.filter((c) => c.code !== local.primaryCurrency).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol}) — {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {local.currencyCount === 2 && (
              <>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.83rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={local.useExchangeRate}
                    onChange={(e) => setLocal((prev) => ({ ...prev, useExchangeRate: e.target.checked }))}
                  />
                  Usar tipo de cambio para consolidar totales y convertir entre monedas
                </label>

                {local.useExchangeRate && (
                  <div className="field">
                    <label>
                      Tipo de cambio: 1 {c2.code} ({c2.symbol}) equivale a cuántos {c1.code} ({c1.symbol})
                    </label>
                    <input
                      className="input"
                      type="number"
                      step="0.0001"
                      min="0.0001"
                      required
                      value={local.exchangeRate}
                      onChange={(e) => setLocal((prev) => ({ ...prev, exchangeRate: e.target.value }))}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="submit" className="btn btn-primary btn-sm">
              Guardar configuración
            </button>
          </div>
        </form>

        {/* 3. Notificaciones */}
        <div style={{ borderTop: '1px solid var(--border)', marginTop: 16, paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Bell size={15} /> Notificaciones de pagos y presupuestos
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {!isNotificationSupported()
                ? 'Tu navegador no soporta notificaciones nativas.'
                : notifPerm === 'granted'
                ? 'Notificaciones permitidas en este navegador.'
                : notifPerm === 'denied'
                ? 'Permiso bloqueado en el navegador (puedes reactivarlo en el candado de la barra URL).'
                : 'Actívalas para recibir avisos al abrir la app cuando una cuota esté por vencer.'}
            </span>
            {isNotificationSupported() && notifPerm !== 'denied' && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleEnableNotifications}>
                <Bell size={14} /> {notifPerm === 'granted' ? 'Probar notificación' : 'Activar notificaciones'}
              </button>
            )}
          </div>
        </div>

        {/* 4. Exportar a Excel / Respaldo JSON */}
        <div style={{ borderTop: '1px solid var(--border)', marginTop: 16, paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>Exportar a Excel (CSV) y Respaldo JSON</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-xs" onClick={onExportTransactionsCSV}>
              <FileSpreadsheet size={14} /> Movimientos (.csv)
            </button>
            <button type="button" className="btn btn-secondary btn-xs" onClick={onExportDebtsCSV}>
              <FileSpreadsheet size={14} /> Deudas (.csv)
            </button>
            <button type="button" className="btn btn-secondary btn-xs" onClick={onExportSavingsCSV}>
              <FileSpreadsheet size={14} /> Ahorros (.csv)
            </button>
            <button type="button" className="btn btn-secondary btn-xs" onClick={onExportReceivablesCSV}>
              <FileSpreadsheet size={14} /> Cobros (.csv)
            </button>
            <button type="button" className="btn btn-secondary btn-xs" onClick={onExportJSON}>
              <Download size={14} /> Respaldo JSON
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} /> Importar JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </div>
          {importError && <div style={{ color: 'var(--danger)', fontSize: '0.79rem' }}>{importError}</div>}
        </div>

        {/* 5. Datos iniciales */}
        <div style={{ borderTop: '1px solid var(--border)', marginTop: 16, paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>Reiniciar datos</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => {
                if (window.confirm('¿Cargar los datos de ejemplo? Esto reemplazará tus datos actuales.')) {
                  onLoadSample();
                  onClose();
                }
              }}
            >
              <RotateCcw size={14} /> Cargar datos de ejemplo
            </button>
            <button
              type="button"
              className="btn btn-danger btn-xs"
              onClick={() => {
                if (window.confirm('¿Seguro que quieres borrar todos los datos y empezar desde cero?')) {
                  onClearAll();
                  onClose();
                }
              }}
            >
              <Trash2 size={14} /> Empezar desde cero
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
