import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, WhereOptions } from 'sequelize';
import { Employee } from 'src/employee/models/employee.model';
import { EmployeeGroup } from 'src/employee_group/models/employee_group.model';
import { Group } from 'src/group/models/group.model';
import { Student } from 'src/student/models/student.model';
import { StudentGroup } from 'src/student_group/models/student_group.model';
import { studentPrice } from 'src/student_group/student-price.util';
import { Payment } from './models/payment.model';
import { PaymentPromise } from './models/payment-promise.model';
import { calcRemainingDebt, tashkentNow } from './payment-debt.util';

export const DEBTOR_TYPES = ['all', 'partial', 'due'] as const;
export type DebtorType = (typeof DEBTOR_TYPES)[number];

export type DebtorQuery = {
  school_id: number;
  type: DebtorType;
  year: string;
  month: string;
  group_id?: number;
  employee_id?: number;
  search?: string;
  page?: number;
  limit?: number;
  export?: boolean;
};

export type DebtorRow = {
  student_id: number;
  student_name: string;
  phone_number: string;
  parents_phone_number: string;
  has_bot: boolean;
  group_id: number;
  group_name: string;
  group_start_date: string;
  teacher_name: string;
  year: string;
  month: string;
  price: number;
  paid: number;
  discount: number;
  debt: number;
  status: 'unpaid' | 'partial';
  last_payment_at: Date | null;
  promise: {
    reason: string;
    due_date: string;
    reminder_status: string;
    overdue_days: number;
  } | null;
};

const OPEN_PROMISE = { [Op.ne]: 'closed' };
const DAY_MS = 24 * 60 * 60 * 1000;

const keyOf = (p: {
  student_id: number;
  group_id: number;
  year: string;
  month: string;
}) => `${p.student_id}:${p.group_id}:${p.year}:${p.month}`;

/**
 * Qarzdorlar bo'limi: tanlangan oy bo'yicha qarzdorlar va qisman to'laganlar,
 * hamda va'da qilingan to'lov sanasi kelgan (yoki o'tib ketgan) o'quvchilar.
 * Qarz to'lov qabul qilishdagi bilan bir xil hisoblanadi (calcRemainingDebt).
 */
@Injectable()
export class DebtorReportService {
  constructor(
    @InjectModel(StudentGroup) private repoStudentGroup: typeof StudentGroup,
    @InjectModel(Payment) private repoPayment: typeof Payment,
    @InjectModel(PaymentPromise) private repoPromise: typeof PaymentPromise,
    @InjectModel(Group) private repoGroup: typeof Group,
  ) {}

  async report(query: DebtorQuery) {
    const { school_id, type, year, month } = query;
    if (!DEBTOR_TYPES.includes(type)) {
      throw new BadRequestException(
        "type: all, partial yoki due bo'lishi kerak",
      );
    }
    if (!/^\d{4}$/.test(year) || !/^(0[1-9]|1[0-2])$/.test(month)) {
      throw new BadRequestException(
        "year YYYY, month MM ko'rinishida bo'lishi kerak",
      );
    }

    const groupIds = await this.allowedGroupIds(query);
    const today = tashkentNow().date;
    const [monthRows, dueRows] = await Promise.all([
      this.monthDebtors(school_id, year, month, groupIds, today),
      this.dueDebtors(school_id, groupIds, today),
    ]);

    const search = query.search?.trim().toLowerCase();
    const match = (r: DebtorRow) =>
      !search ||
      r.student_name.toLowerCase().includes(search) ||
      r.phone_number?.includes(search) ||
      r.parents_phone_number?.includes(search);

    const lists: Record<DebtorType, DebtorRow[]> = {
      all: monthRows.filter(match),
      partial: monthRows.filter((r) => r.status === 'partial' && match(r)),
      due: dueRows.filter(match),
    };
    const sumDebt = (rows: DebtorRow[]) =>
      rows.reduce((total, r) => total + r.debt, 0);
    const summary = Object.fromEntries(
      DEBTOR_TYPES.map((t) => [
        t,
        { count: lists[t].length, debt: sumDebt(lists[t]) },
      ]),
    );

    const rows = lists[type];
    const limit = query.export
      ? rows.length || 1
      : Math.min(Math.max(Number(query.limit) || 15, 1), 100);
    const page = query.export ? 1 : Math.max(Number(query.page) || 1, 1);

    return {
      status: 200,
      data: {
        records: rows.slice((page - 1) * limit, page * limit),
        summary,
        today,
        pagination: {
          currentPage: page,
          limit,
          total_pages: Math.ceil(rows.length / limit),
          total_count: rows.length,
        },
      },
    };
  }

  /** O'qituvchi yoki guruh tanlangan bo'lsa, shu guruhlar bilan cheklanadi. */
  private async allowedGroupIds(query: DebtorQuery): Promise<number[] | null> {
    if (!query.group_id && !query.employee_id) return null;

    const groups = await this.repoGroup.findAll({
      where: {
        school_id: query.school_id,
        ...(query.group_id && { id: query.group_id }),
      },
      attributes: ['id'],
      include: query.employee_id
        ? [
            {
              model: EmployeeGroup,
              where: { employee_id: query.employee_id },
              attributes: [],
              required: true,
            },
          ]
        : [],
    });
    return groups.map((g) => g.id);
  }

  private groupInclude(school_id: number) {
    return {
      model: Group,
      where: { school_id, status: true },
      attributes: ['id', 'name', 'price', 'start_date'],
      include: [
        {
          model: EmployeeGroup,
          attributes: ['id'],
          include: [{ model: Employee, attributes: ['full_name'] }],
        },
      ],
    };
  }

  private studentInclude(school_id: number) {
    return {
      model: Student,
      // Arxivdagi o'quvchilar qarzdor hisoblanmaydi
      where: { school_id, status: true },
      attributes: [
        'id',
        'full_name',
        'phone_number',
        'parents_phone_number',
        'parent_chat_id',
      ],
    };
  }

  private async monthDebtors(
    school_id: number,
    year: string,
    month: string,
    groupIds: number[] | null,
    today: string,
  ): Promise<DebtorRow[]> {
    if (groupIds && !groupIds.length) return [];
    // Oy oxiridan keyin guruhga qo'shilganlar shu oy uchun qarzdor emas
    const monthEnd = new Date(Date.UTC(+year, +month, 1) - 5 * 3600 * 1000);

    const studentGroups = await this.repoStudentGroup.findAll({
      where: {
        createdAt: { [Op.lt]: monthEnd },
        ...(groupIds && { group_id: { [Op.in]: groupIds } }),
      },
      attributes: ['student_id', 'group_id', 'price'],
      include: [this.studentInclude(school_id), this.groupInclude(school_id)],
    });
    if (!studentGroups.length) return [];

    const keyWhere = {
      school_id,
      year,
      month,
      group_id: {
        [Op.in]: [...new Set(studentGroups.map((sg) => sg.group_id))],
      },
    };
    const [payments, promises] = await Promise.all([
      this.repoPayment.findAll({
        where: { ...keyWhere, status: { [Op.ne]: 'delete' } },
        attributes: [
          'student_id',
          'group_id',
          'year',
          'month',
          'price',
          'discount',
          'discountSum',
          'createdAt',
        ],
      }),
      this.repoPromise.findAll({
        where: { ...keyWhere, status: OPEN_PROMISE },
        order: [['id', 'ASC']],
      }),
    ]);

    const paymentsByKey = this.groupBy(payments);
    const promiseByKey = new Map(promises.map((p) => [keyOf(p), p]));

    return studentGroups
      .map((sg) =>
        this.toRow(
          sg.student,
          sg.group,
          studentPrice(sg.group.price, sg),
          year,
          month,
          paymentsByKey.get(keyOf({ ...sg.get(), year, month })) || [],
          promiseByKey.get(keyOf({ ...sg.get(), year, month })),
          today,
        ),
      )
      .filter((row) => row.debt > 0)
      .sort(
        (a, b) =>
          b.debt - a.debt || a.student_name.localeCompare(b.student_name),
      );
  }

  private async dueDebtors(
    school_id: number,
    groupIds: number[] | null,
    today: string,
  ): Promise<DebtorRow[]> {
    if (groupIds && !groupIds.length) return [];

    const promises = await this.repoPromise.findAll({
      where: {
        school_id,
        status: OPEN_PROMISE,
        ...(groupIds && { group_id: { [Op.in]: groupIds } }),
      },
      include: [this.studentInclude(school_id), this.groupInclude(school_id)],
      order: [['id', 'ASC']],
    });
    // Bir oy uchun bir nechta ochiq va'da bo'lsa, eng oxirgisi amal qiladi
    const latest = [
      ...new Map(promises.map((p) => [keyOf(p), p])).values(),
    ].filter((p) => p.due_date <= today);
    if (!latest.length) return [];

    const [payments, studentGroups] = await Promise.all([
      this.repoPayment.findAll({
        where: {
          school_id,
          status: { [Op.ne]: 'delete' },
          [Op.or]: latest.map(({ student_id, group_id, year, month }) => ({
            student_id,
            group_id,
            year,
            month,
          })),
        } as WhereOptions<Payment>,
      }),
      this.repoStudentGroup.findAll({
        where: {
          [Op.or]: latest.map(({ student_id, group_id }) => ({
            student_id,
            group_id,
          })),
        },
        attributes: ['student_id', 'group_id', 'price'],
      }),
    ]);
    const paymentsByKey = this.groupBy(payments);

    return latest
      .map((promise) => {
        const sg = studentGroups.find(
          (x) =>
            x.student_id === promise.student_id &&
            x.group_id === promise.group_id,
        );
        return this.toRow(
          promise.student,
          promise.group,
          studentPrice(promise.group.price, sg),
          promise.year,
          promise.month,
          paymentsByKey.get(keyOf(promise)) || [],
          promise,
          today,
        );
      })
      .filter((row) => row.debt > 0)
      .sort(
        (a, b) =>
          b.promise.overdue_days - a.promise.overdue_days ||
          a.student_name.localeCompare(b.student_name),
      );
  }

  private groupBy(payments: Payment[]) {
    const map = new Map<string, Payment[]>();
    for (const p of payments) {
      const key = keyOf(p);
      map.set(key, [...(map.get(key) || []), p]);
    }
    return map;
  }

  private toRow(
    student: Student,
    group: Group,
    price: number,
    year: string,
    month: string,
    payments: Payment[],
    promise: PaymentPromise | undefined,
    today: string,
  ): DebtorRow {
    const debt = calcRemainingDebt(price, payments);
    const paid = payments.reduce((total, p) => total + Number(p.price), 0);
    const lastPayment = payments.reduce<Date | null>(
      (last, p) => (!last || p.createdAt > last ? p.createdAt : last),
      null,
    );

    return {
      student_id: student.id,
      student_name: student.full_name,
      phone_number: student.phone_number,
      parents_phone_number: student.parents_phone_number,
      has_bot: !!student.parent_chat_id,
      group_id: group.id,
      group_name: group.name,
      group_start_date: group.start_date,
      teacher_name:
        group.employee?.[0]?.employee?.full_name || "Noma'lum o'qituvchi",
      year,
      month,
      price,
      paid,
      discount: Math.max(price - paid - debt, 0),
      debt,
      status: paid > 0 ? 'partial' : 'unpaid',
      last_payment_at: lastPayment,
      promise: promise
        ? {
            reason: promise.reason,
            due_date: promise.due_date,
            reminder_status: promise.status,
            overdue_days: Math.max(
              Math.round(
                (Date.parse(today) - Date.parse(promise.due_date)) / DAY_MS,
              ),
              0,
            ),
          }
        : null,
    };
  }
}
