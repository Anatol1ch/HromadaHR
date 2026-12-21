import type { PersonnelIssue } from '../../../shared/personnel-control'

export function overviewIssueTitle(issue: PersonnelIssue) {
  if (issue.category === 'data_incomplete') {
    const missing = issue.metrics?.find(metric => metric.kind === 'incomplete')
    if (missing?.label === 'Поточний ранг' && missing.value === 'Не внесено') return 'Не внесено поточний ранг'
    if (missing?.label === 'Підтверджена надбавка' && missing.value === 'Не внесена') return 'Не внесено розмір надбавки'
    if (issue.direction === 'allowance' && issue.title === 'Уточнити опорний стаж') return 'Уточнити облік стажу'
    return issue.direction === 'rank' ? 'Уточнити відомості про ранг' : 'Уточнити кадрові відомості'
  }
  if (issue.direction === 'allowance') return 'Надбавка за вислугу років'
  if (issue.direction === 'service_leave') return 'Додаткова відпустка за стаж ОМС'
  if (issue.title.startsWith('Перевірити можливість присвоєння ')) return issue.title.replace('Перевірити можливість присвоєння ', 'Можливе присвоєння ')
  return 'Відомості про ранг'
}
