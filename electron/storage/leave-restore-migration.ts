// Migration 30. Keep this SQL immutable after publication.
export const leaveRestoreSql = `
DROP TRIGGER leave_record_identity_update;
CREATE TRIGGER leave_record_identity_update BEFORE UPDATE ON leave_records
WHEN NEW.id!=OLD.id OR NEW.employee_id!=OLD.employee_id OR NEW.request_id!=OLD.request_id
  OR NEW.request_json!=OLD.request_json OR NEW.created_at!=OLD.created_at
  OR (OLD.status='cancelled' AND NOT (
    NEW.status='active' AND NEW.revision=OLD.revision+1
    AND NEW.leave_type=OLD.leave_type AND NEW.start_date=OLD.start_date
    AND NEW.end_date=OLD.end_date AND NEW.used_days=OLD.used_days
    AND NEW.order_number IS OLD.order_number AND NEW.order_date IS OLD.order_date
    AND NEW.duration_explanation IS OLD.duration_explanation AND NEW.grant_basis IS OLD.grant_basis
    AND NEW.cancelled_at IS NULL AND NEW.cancel_reason IS NULL
  ) AND (NEW.status!='cancelled' OR NEW.leave_type!=OLD.leave_type OR NEW.start_date!=OLD.start_date
    OR NEW.end_date!=OLD.end_date OR NEW.used_days!=OLD.used_days
    OR NEW.order_number IS NOT OLD.order_number OR NEW.order_date IS NOT OLD.order_date
    OR NEW.duration_explanation IS NOT OLD.duration_explanation OR NEW.grant_basis IS NOT OLD.grant_basis))
BEGIN SELECT RAISE(ABORT,'immutable leave identity'); END;

CREATE TRIGGER leave_restore_allocations BEFORE UPDATE OF status ON leave_records
WHEN OLD.status='cancelled' AND NEW.status='active' AND (
  (NEW.leave_type IN ('annual_main','oms_service_additional','children_social_additional')
    AND coalesce((SELECT sum(days) FROM leave_allocations WHERE record_id=OLD.id),0)!=NEW.used_days)
  OR (NEW.leave_type NOT IN ('annual_main','oms_service_additional','children_social_additional')
    AND EXISTS(SELECT 1 FROM leave_allocations WHERE record_id=OLD.id))
  OR EXISTS(SELECT 1 FROM leave_allocations a LEFT JOIN leave_period_balances p ON p.id=a.period_id
    WHERE a.record_id=OLD.id AND (p.id IS NULL OR p.employee_id!=NEW.employee_id OR p.leave_type!=NEW.leave_type
      OR a.days+coalesce((SELECT sum(b.days) FROM leave_allocations b JOIN leave_records r ON r.id=b.record_id
        WHERE b.period_id=a.period_id AND r.status='active' AND r.id!=OLD.id),0)>p.confirmed_days))
)
BEGIN SELECT RAISE(ABORT,'invalid restored leave allocation'); END;

DROP TRIGGER leave_special_full_duration_update;
CREATE TRIGGER leave_special_full_duration_update BEFORE UPDATE OF leave_type,start_date,end_date,used_days,status ON leave_records
WHEN ((NEW.leave_type='veteran_special_leave' AND (NEW.used_days!=14 OR julianday(NEW.end_date)-julianday(NEW.start_date)+1!=14))
  OR (NEW.leave_type='chernobyl_special_leave' AND (NEW.used_days!=16 OR julianday(NEW.end_date)-julianday(NEW.start_date)+1!=16)))
  AND NOT (((OLD.status='active' AND NEW.status IN ('active','cancelled')) OR (OLD.status='cancelled' AND NEW.status='active'))
    AND OLD.leave_type=NEW.leave_type AND OLD.start_date=NEW.start_date
    AND OLD.end_date=NEW.end_date AND OLD.used_days=NEW.used_days)
BEGIN SELECT RAISE(ABORT,'invalid special leave duration'); END;`
