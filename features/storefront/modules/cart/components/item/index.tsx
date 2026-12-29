"use client";
import { TableCell, TableRow } from "@/components/ui/table";

import CartItemSelect from "@/features/storefront/modules/cart/components/cart-item-select";
import DeleteButton from "@/features/storefront/modules/common/components/delete-button";
import LineItemOptions from "@/features/storefront/modules/common/components/line-item-options";
import LineItemPrice from "@/features/storefront/modules/common/components/line-item-price";
import LineItemUnitPrice from "@/features/storefront/modules/common/components/line-item-unit-price";
import Thumbnail from "@/features/storefront/modules/products/components/thumbnail";
import { updateLineItem } from "@/features/storefront/lib/data/cart";
import { useState } from "react";
import ErrorMessage from "@/features/storefront/modules/checkout/components/error-message";
import LocalizedClientLink from "@/features/storefront/modules/common/components/localized-client-link";
import { RiLoader2Fill } from "@remixicon/react";
import { Button } from "@/components/ui/button";

interface CartItemProps {
  item: any;
  region: any;
  type?: "full" | "preview";
}

const Item = ({ item, region, type = "full" }: CartItemProps) => {
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState(null);

  const { handle } = item.productVariant.product;

  const maxQuantity = Math.min(
    item.productVariant.inventoryQuantity > 0
      ? item.productVariant.inventoryQuantity
      : 10,
    10
  );

  const changeQuantity = async (quantity: number) => {
    setError(null);
    setUpdating(true);

    const message = await updateLineItem({
      lineId: item.id,
      quantity,
    })
      .catch((err) => {
        return err.message;
      })
      .finally(() => {
        setUpdating(false);
      });

    message && setError(message);
  };

  const quantityControls = (
    <>
      <div className="flex gap-2 items-center w-32">
        <CartItemSelect
          value={item.quantity}
          onChange={(e) => changeQuantity(parseInt(e.target.value))}
          min={1}
          max={maxQuantity}
          step={1}
          className="w-20 h-10"
        />
        {updating ? (
          <Button size="icon" variant="outline" disabled>
            <RiLoader2Fill className="animate-spin" />
          </Button>
        ) : (
          <DeleteButton id={item.id} />
        )}
      </div>
      <ErrorMessage error={error} />
    </>
  );

  // checkout summary: one compact row, so a long title can't squeeze into a tall column
  if (type === "preview") {
    return (
      <TableRow className="w-full">
        <TableCell className="!px-0 py-3">
          <div className="flex items-start gap-3 whitespace-normal">
            <LocalizedClientLink href={`/products/${handle}`} className="w-16 shrink-0">
              <Thumbnail thumbnail={item.productVariant.product.thumbnail} size="square" />
            </LocalizedClientLink>
            <div className="min-w-0 flex-1 text-left">
              <p className="line-clamp-2 text-sm font-semibold">{item.title}</p>
              <LineItemOptions variantTitle={item.productVariant?.title} />
              <p className="text-sm text-muted-foreground">Qty: {item.quantity}</p>
            </div>
            <div className="shrink-0 text-sm">
              <LineItemPrice item={item} style="tight" />
            </div>
          </div>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <TableRow className="w-full">
      <TableCell className="!pl-0 p-4 w-24">
        <LocalizedClientLink
          href={`/products/${handle}`}
          className="flex sm:w-24 w-12"
        >
          <Thumbnail
            thumbnail={item.productVariant.product.thumbnail}
            size="square"
          />
        </LocalizedClientLink>
      </TableCell>

      <TableCell className="text-left">
        <p className="line-clamp-2 whitespace-normal text-base font-semibold">
          {item.title}
        </p>
        <LineItemOptions
          variant={{ sku: item.productVariant?.sku || "" }}
          variantTitle={item.productVariant?.title}
        />
        {/* On phones the quantity and remove controls sit under the title, so the
            row keeps a margin on the right and the line total stays in view. */}
        <div className="mt-3 sm:hidden">{quantityControls}</div>
      </TableCell>

      <TableCell className="hidden sm:table-cell">{quantityControls}</TableCell>

      <TableCell className="hidden sm:table-cell">
        <LineItemUnitPrice item={item} style="tight" />
        </TableCell>

      <TableCell className="!pr-0">
        <LineItemPrice item={item} style="tight" />
      </TableCell>
    </TableRow>
  );
};

export default Item;
