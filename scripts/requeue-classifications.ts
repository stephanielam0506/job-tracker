import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const result = await prisma.email.updateMany({
    where: {
      isJobRelated: false,
      emailType: "other",
      applicationId: null,
    },
    data: {
      isJobRelated: null,
      emailType: null,
      classifiedAt: null,
    },
  });

  console.log(
    `Requeued ${result.count} false/other classifications. Click Sync Gmail to classify them again.`
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
