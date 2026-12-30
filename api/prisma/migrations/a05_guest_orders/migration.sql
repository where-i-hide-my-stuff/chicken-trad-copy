-- Customers order without an account. Old orders keep their owner.
-- The random request id is now also the key that lets a customer see their own order
ALTER TABLE "Order" ALTER COLUMN "userId" DROP NOT NULL;

DROP INDEX "Order_userId_requestId_key";

CREATE UNIQUE INDEX "Order_requestId_key" ON "Order"("requestId");
