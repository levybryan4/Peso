import React from 'react';
import { formatCurrency } from '../utils/currency';

/**
 * Muestra un total en 1 o 2 monedas configurables, con o sin tipo de cambio.
 */
export function MultiCurrencyValue({ totals, settings, valueClass = '' }) {
  const { primary, secondary, totalPrimary, totalSecondary, primaryCode, secondaryCode, useRate } = totals;
  const displayMode = settings?.displayMode || 'MIXED';

  // Modo 1 sola moneda: interfaz ultra limpia
  if (!secondaryCode || settings?.currencyCount === 1) {
    return (
      <div className={`kpi-value tabular ${valueClass}`}>
        {formatCurrency(primary, primaryCode)}
      </div>
    );
  }

  // Modo 2 monedas con conversión activada y vista consolidada en primaria
  if (useRate && displayMode === 'PRIMARY') {
    return (
      <>
        <div className={`kpi-value tabular ${valueClass}`}>
          {formatCurrency(totalPrimary, primaryCode)}
        </div>
        <div className="kpi-breakdown">
          <span className="mini-pill c1">{formatCurrency(primary, primaryCode)}</span>
          <span className="mini-pill c2">{formatCurrency(secondary, secondaryCode)}</span>
        </div>
      </>
    );
  }

  // Modo 2 monedas con conversión activada y vista consolidada en secundaria
  if (useRate && displayMode === 'SECONDARY') {
    return (
      <>
        <div className={`kpi-value tabular ${valueClass}`}>
          {formatCurrency(totalSecondary, secondaryCode)}
        </div>
        <div className="kpi-breakdown">
          <span className="mini-pill c2">{formatCurrency(secondary, secondaryCode)}</span>
          <span className="mini-pill c1">{formatCurrency(primary, primaryCode)}</span>
        </div>
      </>
    );
  }

  // Modo Mixto (con o sin tipo de cambio)
  return (
    <>
      <div className={`kpi-value tabular ${valueClass}`} style={{ fontSize: '1.18rem' }}>
        <div>{formatCurrency(primary, primaryCode)}</div>
        <div style={{ fontSize: '1.02rem', opacity: 0.9 }}>{formatCurrency(secondary, secondaryCode)}</div>
      </div>
      {useRate ? (
        <div className="kpi-breakdown">
          <span>Total ≈ {formatCurrency(totalPrimary, primaryCode)}</span>
          <span>({formatCurrency(totalSecondary, secondaryCode)})</span>
        </div>
      ) : (
        <div className="kpi-breakdown">
          <span>Monedas separadas (sin conversión)</span>
        </div>
      )}
    </>
  );
}
