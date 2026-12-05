-- Companies whose jobs the user never wants to see ("Empresas a evitar" in the profile).

-- AlterTable
ALTER TABLE "user_profiles" ADD COLUMN     "blocked_companies" TEXT[] DEFAULT ARRAY[]::TEXT[];

