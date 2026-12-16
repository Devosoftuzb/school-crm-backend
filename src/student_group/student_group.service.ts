import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { CreateStudentGroupDto } from './dto/create-student_group.dto';
import { InjectModel } from '@nestjs/sequelize';
import { StudentGroup } from './models/student_group.model';
import { Group } from 'src/group/models/group.model';

@Injectable()
export class StudentGroupService implements OnModuleInit {
  constructor(@InjectModel(StudentGroup) private repo: typeof StudentGroup) {}

  /** sync() mavjud jadvalga yangi ustun qo'shmaydi, shuning uchun shu yerda. */
  async onModuleInit() {
    await this.repo.sequelize.query(
      'ALTER TABLE "student_group" ADD COLUMN IF NOT EXISTS "price" INTEGER',
    );
  }

  async create(createStudentGroupDto: CreateStudentGroupDto) {
    const oldStudentGroup = await this.repo.findOne({
      where: {
        student_id: createStudentGroupDto.student_id,
        group_id: createStudentGroupDto.group_id,
      },
    });

    if (oldStudentGroup) {
      throw new BadRequestException(`This group already exists`);
    }
    const studentGroup = await this.repo.create({
      student_id: createStudentGroupDto.student_id,
      group_id: createStudentGroupDto.group_id,
    });
    return {
      message: 'Student Group created successfully',
      studentGroup,
    };
  }

  async findOne(id: number) {
    const studentGroup = await this.repo.findByPk(id, {
      include: { all: true },
    });

    if (!studentGroup) {
      throw new BadRequestException(`Student Group with id ${id} not found`);
    }

    return studentGroup;
  }

  async updatePrice(id: number, school_id: number, price: number | null) {
    const studentGroup = await this.repo.findOne({
      where: { id },
      include: [
        { model: Group, where: { school_id }, attributes: ['id', 'price'] },
      ],
    });

    if (!studentGroup) {
      throw new BadRequestException(`Student Group with id ${id} not found`);
    }

    // Guruh narxiga teng bo'lsa individual emas, guruh narxi bilan birga o'zgaradi
    await studentGroup.update({
      price: price === Number(studentGroup.group.price) ? null : price,
    });

    return {
      message: 'Student price updated successfully',
      studentGroup,
    };
  }

  async remove(id: number) {
    const studentGroup = await this.findOne(id);
    await studentGroup.destroy();

    return {
      message: 'Student Group removed successfully',
    };
  }
}
