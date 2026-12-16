import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min, ValidateIf } from 'class-validator';

export class UpdateStudentPriceDto {
  @ApiProperty({
    example: 400000,
    nullable: true,
    description: "O'quvchining individual narxi, null bo'lsa guruh narxi",
  })
  @ValidateIf((dto) => dto.price !== null)
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  price: number | null;
}
