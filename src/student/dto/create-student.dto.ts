import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class CreateStudentDto {
  @ApiProperty({ example: 1, description: 'School ID' })
  @IsNotEmpty()
  @IsInt()
  school_id: number;

  @ApiProperty({ example: 'John Doe', description: 'Parents full name' })
  @IsString()
  parents_full_name: string;

  @ApiProperty({
    example: '+998901234567',
    description: 'Parents phone number',
  })
  @Matches(/^\+998\d{9}$/, {
    message: 'phone_number must be a valid phone number',
  })
  parents_phone_number: string;

  @ApiProperty({ example: 'John Doe', description: 'Student full name' })
  @IsString()
  @IsNotEmpty()
  full_name: string;

  @ApiProperty({
    example: '+998901234567',
    description: 'Student phone number',
  })
  @Matches(/^\+998\d{9}$/, {
    message: 'phone_number must be a valid phone number',
  })
  @IsNotEmpty()
  phone_number: string;

  @ApiProperty({ example: true, description: 'Student status' })
  @IsBoolean()
  @IsNotEmpty()
  status: boolean;

  @ApiProperty({ example: 1, description: 'Group ID' })
  @IsNotEmpty()
  @IsInt()
  group_id: number;

  @ApiProperty({
    example: 400000,
    required: false,
    description: 'Individual narx, berilmasa guruh narxi',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  price?: number;
}
