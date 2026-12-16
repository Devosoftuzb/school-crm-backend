import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { Group } from 'src/group/models/group.model';
import { School } from 'src/school/models/school.model';
import { Student } from 'src/student/models/student.model';
import { Payment } from './payment.model';

/**
 * pending   — muddat kutilmoqda
 * sending   — eslatma hozir yuborilmoqda
 * sent      — muddat kuni eslatma yuborildi (bot yoki SMS)
 * failed    — eslatma bir necha urinishdan keyin ham ketmadi
 * closed    — qarz to'landi, yangi va'da yozildi yoki to'lov o'chirildi
 */
export type PaymentPromiseStatus =
  | 'pending'
  | 'sending'
  | 'sent'
  | 'failed'
  | 'closed';

interface PaymentPromiseAttr {
  school_id: number;
  student_id: number;
  group_id: number;
  payment_id: number;
  year: string;
  month: string;
  reason: string;
  due_date: string;
  status?: PaymentPromiseStatus;
  attempts?: number;
  sent_at?: Date | null;
}

@Table({ tableName: 'payment_promise' })
export class PaymentPromise extends Model<PaymentPromise, PaymentPromiseAttr> {
  @Column({
    type: DataType.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  })
  id: number;

  @ForeignKey(() => School)
  @Column({ type: DataType.INTEGER, allowNull: false, onDelete: 'CASCADE' })
  school_id: number;

  @ForeignKey(() => Student)
  @Column({ type: DataType.INTEGER, allowNull: false, onDelete: 'CASCADE' })
  student_id: number;

  @BelongsTo(() => Student, { onDelete: 'CASCADE' })
  student: Student;

  @ForeignKey(() => Group)
  @Column({ type: DataType.INTEGER, allowNull: false, onDelete: 'CASCADE' })
  group_id: number;

  @BelongsTo(() => Group, { onDelete: 'CASCADE' })
  group: Group;

  @ForeignKey(() => Payment)
  @Column({ type: DataType.INTEGER, allowNull: false, onDelete: 'CASCADE' })
  payment_id: number;

  @Column({ type: DataType.STRING, allowNull: false })
  year: string;

  @Column({ type: DataType.STRING, allowNull: false })
  month: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  reason: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  due_date: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
    defaultValue: 'pending',
  })
  status: PaymentPromiseStatus;

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  attempts: number;

  @Column({ type: DataType.DATE, allowNull: true })
  sent_at: Date | null;
}
