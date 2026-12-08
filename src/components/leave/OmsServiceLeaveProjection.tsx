import InfoSection from '../InfoSection'
import InfoItem from '../InfoItem'
import Alert from '../Alert'
import DataState from '../DataState'
import useOmsServiceLeaveProjection from './useOmsServiceLeaveProjection'
import { serviceDurationLabel } from '../seniority-ranks/service-accounting-model'
import { formatDate } from '../../lib/dates'
import { rightLabels } from './presentation'

/** Shared read-only component; never opens editors or saves eligibility/days. */
export default function OmsServiceLeaveProjection({employeeId,revision=0}:{employeeId:string;revision?:number|string}) {
 const {value,error,onRetry}=useOmsServiceLeaveProjection(employeeId,revision)
 return <InfoSection title="Розрахунок додаткової відпустки за стаж ОМС">
  {error?<Alert variant="error" action={<button type="button" onClick={onRetry} tabIndex={-1}>Повторити</button>}>{error}</Alert>:!value?<DataState kind="loading" compact message="Розрахунок тривалості відпустки…"/>:<>
   {value.status==='not_applicable'?<p className="leave-muted">Спеціальна шкала відпустки посадових осіб ОМС не застосовується до іншого персоналу.</p>:<>
    {value.calculation.current&&<p><strong>{serviceDurationLabel(value.calculation.current)}</strong><span className="leave-period-note">Розрахунок станом на {formatDate(value.calculation.calculatedOn)}</span></p>}
    <dl className="info-grid">
     {value.recommendedDays!==null&&<InfoItem label={!value.calculation.accrues?'Шкала за підтвердженими даними':'Рекомендована тривалість'} value={`${value.recommendedDays} к. дн.`}/>}
     <InfoItem label="Збережене кадрове рішення" value={rightLabels[value.rightStatus]}/>
     <InfoItem label="Ефективне право" value={value.rightDecision.status==='has_right'?
      value.rightDecision.source==='calculated'?'Визначено автоматично':'Підтверджено кадровиком':
      value.rightDecision.status==='no_right'?value.rightDecision.source==='calculated'?'Автоматично не підтверджено':'Права немає':
      value.rightDecision.status==='not_applicable'?'Не застосовується':'Потрібна перевірка'}/>
     {value.acquiredOn&&<InfoItem label="Внесена дата набуття права" value={formatDate(value.acquiredOn)}/>}
     {value.nextThreshold&&<InfoItem label="Наступний поріг" value={`Понад ${value.nextThreshold.years} років — ${value.nextThreshold.days} к. дн.`}/>}
     {value.reviewOn&&<InfoItem label="Орієнтовна перевірка" value={formatDate(value.reviewOn)}/>}
    </dl>
    {value.status==='missing_service_data'&&<p className="leave-muted">Для розрахунку внесіть підтверджені відомості стажу в особовій картці.</p>}
    {value.status==='requires_review'&&<Alert variant="warning">Розрахунок потребує перевірки опорних відомостей і календарних дат.</Alert>}
    {value.status==='calculated'&&!value.calculation.accrues&&<p className="leave-muted">Набір містить лише завершені періоди. Майбутнє накопичення стажу не прогнозується.</p>}
    {value.status==='calculated'&&value.nextThreshold&&!value.reviewOn&&<p className="leave-muted">Дату наступного порогу в підтримуваному календарному діапазоні визначити неможливо.</p>}
    {value.rightDecision.status==='requires_review'&&<Alert variant="warning">{value.rightDecision.reason==='law_change'?'Застосовуються нові умови надання додаткової відпустки за стаж ОМС; наявних даних недостатньо для автоматичного висновку.':
      value.rightDecision.reason==='manual_conflict'?'Надійний розрахунок стажу не збігається зі збереженим кадровим рішенням.':
      value.rightDecision.reason==='estimate'?'Розрахунок стажу має оцінний характер і не визначає право автоматично.':
      'Для автоматичного визначення права потрібні достовірні підтверджені дані стажу.'}</Alert>}
    {value.currentPeriods.filter(p=>p.comparison==='different').map(p=><p key={p.id} className="leave-muted">За поточний період {formatDate(p.periodStart)}–{formatDate(p.periodEnd)} підтверджено {p.confirmedDays} днів; розрахункова тривалість — {value.recommendedDays}. Це привід перевірити підстави, а не висновок про помилку.</p>)}
    {value.historicalBalancePresent&&<p className="leave-muted">Історичний залишок не порівнюється з нормативною тривалістю: він може враховувати попередні використання.</p>}
    <p className="leave-muted">Розрахунок права не підтверджує дні конкретного періоду. Підтверджені дні, залишки та дата набуття права не змінюються автоматично.</p>
   </>}
  </>}
 </InfoSection>
}
