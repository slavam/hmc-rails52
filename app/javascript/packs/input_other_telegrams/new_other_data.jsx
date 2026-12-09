import React, { useState, useMemo, useEffect } from 'react';
import Select from 'react-select';
import PropTypes from 'prop-types';

// -------------------- Константы --------------------
const DEFAULT_STATION = { value: '1', label: 'Донецк' };
const DEFAULT_POINT = { value: 'Макеевка', label: 'Макеевка' };
const DEFAULT_PERIOD = { value: 'day', label: 'День' };
const DEFAULT_TERM = { value: '00', label: '00:00' };

const STATION_IDS = [1, 2, 3, 4, 5, 10];
const POINTS = [
  'Макеевка', 'Кировский', 'Авдотьино', 'Старобешево', 'Тельманово',
  'Раздольное', 'Стрюково', 'Дмитровка', 'Новоселовка', 'Благодатное',
  'Алексеево-Орловка', 'Николаевка',
].map((p) => ({ value: p, label: p }));
const PERIODS = [
  { value: 'day', label: 'День' },
  { value: 'night', label: 'Ночь' },
];
const TERMS = ['00', '03', '06', '09', '12', '15', '18', '21'].map((h) => ({
  value: h, label: `${h}:00`,
}));

// -------------------- Утилиты --------------------
const pad2 = (n) => String(n).padStart(2, '0');

const getLocalHour = (localTime) => {
  const hours = Math.floor(Number(localTime.substr(11)) / 3) * 3;
  return pad2(hours);
};

const makeInitialState = (props) => ({
  localDate: props.localTime.substr(0, 10),
  localHour: getLocalHour(props.localTime),
  station:
    props.stationId !== ''
      ? { value: props.stationId, label: props.stationName }
      : DEFAULT_STATION,
  dataType: { value: 'temp', label: props.otherTypes.temp },
  value: '',
  observationDate: props.currDate,
  message: '',
  point: DEFAULT_POINT,
  period: DEFAULT_PERIOD,
  term: DEFAULT_TERM,
  errors: [],
});

// Чистая функция сборки payload
const buildObservation = (state, inputMode) => {
  const { dataType, observationDate, station, message, value, point, period, term, localDate, localHour } = state;

  switch (dataType.value) {
    case 'duty':
    case 'duty_synoptic':
      return {
        data_type: dataType.value,
        obs_date: observationDate,
        station_id: station.value,
        description: message,
      };
    case 'perc':
      return {
        data_type: dataType.value,
        value,
        obs_date: observationDate,
        source: point.value,
        period: period.value,
        description: message,
      };
    case 'wind':
      return {
        data_type: dataType.value,
        value,
        obs_date: inputMode === 'normal' ? localDate : observationDate,
        period: inputMode === 'normal' ? localHour : term.value,
        station_id: station.value,
      };
    default:
      return {
        data_type: dataType.value,
        value,
        obs_date: observationDate,
        station_id: station.value,
      };
  }
};

// -------------------- Компонент --------------------
export default function NewOtherData({
  localTime,
  stationId,
  stationName,
  otherTypes,
  currDate,
  inputMode,
  stations,
  onDataTypeChange,
  onFormSubmit,
}) {
  const [state, setState] = useState(() =>
    makeInitialState({ localTime, stationId, stationName, otherTypes, currDate })
  );

  // Сброс состояния при смене внешних пропсов (например, stationId)
  useEffect(() => {
    setState(makeInitialState({ localTime, stationId, stationName, otherTypes, currDate }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stationId, localTime, currDate]);

  // Мемоизация опций
  const typeOptions = useMemo(
    () => Object.entries(otherTypes).map(([value, label]) => ({ value, label })),
    [otherTypes]
  );
  const stationOptions = useMemo(
    () => STATION_IDS.map((id) => ({ value: id, label: stations[id] })),
    [stations]
  );

  // Универсальный setter
  const patch = (changes) => setState((prev) => ({ ...prev, errors: [], ...changes }));

  const handleTypeSelected = (val) => {
    onDataTypeChange(val.value);
    patch({ dataType: val });
  };
  const handleStationSelected = (station) => patch({ station });
  const handlePointSelected = (point) => patch({ point });
  const handlePeriodSelected = (period) => patch({ period });
  const handleTermSelected = (term) => patch({ term });
  const handleDescriptionChange = (e) => patch({ message: e.target.value });
  const handleValueChange = (e) => patch({ value: e.target.value });
  const handleDateChange = (e) => patch({ observationDate: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    const { dataType, value } = state;

    if (!value && dataType.value !== 'duty' && dataType.value !== 'duty_synoptic') {
      setState((prev) => ({ ...prev, errors: ['Не задано значение'] }));
      return;
    }

    const observation = buildObservation(state, inputMode);

    // сброс формы
    setState({
      ...makeInitialState({ localTime, stationId, stationName, otherTypes, currDate }),
      observationDate: state.observationDate, // сохраняем выбранную дату
    });

    onFormSubmit({ other_observation: observation });
  };

  // -------- Общие фрагменты формы --------
  const renderDateInput = () =>
    inputMode === 'normal' ? (
      <td>{state.observationDate}</td>
    ) : (
      <td>
        <input
          type="date"
          name="input-date"
          value={state.observationDate}
          onChange={handleDateChange}
          required
          autoComplete="on"
        />
      </td>
    );

  const renderStation = () =>
    stationId === '' ? (
      <td>
        <Select value={state.station} onChange={handleStationSelected} options={stationOptions} />
      </td>
    ) : (
      <td>{state.station.label}</td>
    );

  const typeSelect = (
    <td>
      <Select
        id="types"
        options={typeOptions}
        onChange={handleTypeSelected}
        value={state.dataType}
      />
    </td>
  );

  // -------- Рендер таблицы по типу --------
  const renderForm = () => {
    const type = state.dataType.value;

    if (type === 'perc') {
      return {
        header: (
          <tr>
            <th width="220px">Тип данных</th>
            <th>Дата наблюдения</th>
            <th width="140px">Пост</th>
            <th width="110px">Период</th>
            <th>Дополнение</th>
            <th>Значение</th>
          </tr>
        ),
        row: (
          <tr>
            {typeSelect}
            {renderDateInput()}
            <td>
              <Select id="points" options={POINTS} onChange={handlePointSelected} value={state.point} />
            </td>
            <td>
              <Select id="periods" options={PERIODS} onChange={handlePeriodSelected} value={state.period} />
            </td>
            <td>
              <input type="text" value={state.message} onChange={handleDescriptionChange} />
            </td>
            <td>
              <input
                lang="en"
                step="0.1"
                type="number"
                value={state.value}
                onChange={handleValueChange}
              />
            </td>
          </tr>
        ),
      };
    }

    if (type === 'wind') {
      const showLocalDate = inputMode === 'normal';
      return {
        header: (
          <tr>
            <th width="220px">Тип данных</th>
            <th width="140px">Дата наблюдения</th>
            <th>Время</th>
            <th>Метеостанция</th>
            <th>Значение</th>
          </tr>
        ),
        row: (
          <tr>
            {typeSelect}
            {showLocalDate ? <td>{state.localDate}</td> : renderDateInput()}
            {showLocalDate ? (
              <td>{state.localHour}</td>
            ) : (
              <td>
                <Select id="terms" options={TERMS} onChange={handleTermSelected} value={state.term} />
              </td>
            )}
            {renderStation()}
            <td>
              <input type="number" value={state.value} onChange={handleValueChange} />
            </td>
          </tr>
        ),
      };
    }

    if (type === 'duty' || type === 'duty_synoptic') {
      return {
        header: (
          <tr>
            <th width="220px">Тип данных</th>
            <th width="140px">Дата дежурства</th>
            <th>Метеостанция</th>
            <th>Дежурный/время</th>
          </tr>
        ),
        row: (
          <tr>
            {typeSelect}
            <td>
              <input
                type="date"
                name="input-date"
                value={state.observationDate}
                onChange={handleDateChange}
                required
                autoComplete="on"
              />
            </td>
            {renderStation()}
            <td>
              <input type="text" value={state.message} onChange={handleDescriptionChange} />
            </td>
          </tr>
        ),
      };
    }

    // default (temp, и т.п.)
    return {
      header: (
        <tr>
          <th width="220px">Тип данных</th>
          <th>Дата наблюдения</th>
          <th>Метеостанция</th>
          <th>Значение</th>
        </tr>
      ),
      row: (
        <tr>
          {typeSelect}
          {renderDateInput()}
          {renderStation()}
          <td>
            <input type="number" value={state.value} onChange={handleValueChange} step="0.1"/>
          </td>
        </tr>
      ),
    };
  };

  const { header, row } = renderForm();

  return (
    <div>
      <form className="telegramForm" onSubmit={handleSubmit}>
        <table className="table table-hover">
          <thead>{header}</thead>
          <tbody>{row}</tbody>
        </table>
        <p>
          <span style={{ color: 'red' }}>{state.errors[0]}</span>
        </p>
        <input type="submit" value="Сохранить" />
      </form>
    </div>
  );
}

NewOtherData.propTypes = {
  localTime: PropTypes.string.isRequired,
  stationId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  stationName: PropTypes.string,
  otherTypes: PropTypes.object.isRequired,
  currDate: PropTypes.string.isRequired,
  inputMode: PropTypes.string.isRequired,
  stations: PropTypes.object.isRequired,
  onDataTypeChange: PropTypes.func.isRequired,
  onFormSubmit: PropTypes.func.isRequired,
};