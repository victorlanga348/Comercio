import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator'

export class RegisterDto {
  @IsEmail()
  @MaxLength(320)
  email!: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  fullName!: string

  @IsString()
  @MinLength(12)
  @MaxLength(200)
  password!: string
}
