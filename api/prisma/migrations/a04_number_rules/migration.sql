-- The server already checks these. The database refuses them too, whatever writes to it.
-- Stops if an old row breaks a rule: correct that row and run it again

ALTER TABLE "Item" ADD CONSTRAINT "Item_priceCents_check" CHECK ("priceCents" >= 0);

ALTER TABLE "Order" ADD CONSTRAINT "Order_totalCents_check" CHECK ("totalCents" >= 0),
ADD CONSTRAINT "Order_deliveryFeeCents_check" CHECK ("deliveryFeeCents" >= 0),
ADD CONSTRAINT "Order_totalUsdCents_check" CHECK ("totalUsdCents" >= 0);

ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_priceCents_check" CHECK ("priceCents" >= 0),
ADD CONSTRAINT "OrderLine_quantity_check" CHECK ("quantity" >= 1);

ALTER TABLE "DeliveryArea" ADD CONSTRAINT "DeliveryArea_feeCents_check" CHECK ("feeCents" >= 0);

ALTER TABLE "ShopSettings" ADD CONSTRAINT "ShopSettings_usdRate_check" CHECK ("usdRate" > 0),
ADD CONSTRAINT "ShopSettings_hours_check" CHECK ("opensAt" BETWEEN 0 AND 24 AND "closesAt" BETWEEN 0 AND 24);
