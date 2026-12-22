import json, sys, re
CATS = [
 ("seedcol1","Custom T-Shirts & Hoodies","custom-t-shirts-hoodies"),
 ("seedcol2","Personalised Mugs & Drinkware","personalised-mugs-drinkware"),
 ("seedcol3","Personalised Gifts & Hampers","personalised-gifts-hampers"),
 ("seedcol4","Phone Accessories & Gadgets","phone-accessories-gadgets"),
 ("seedcol5","Home Decor & Lighting","home-decor-lighting"),
 ("seedcol6","Jewellery & Accessories","jewellery-accessories"),
 ("seedcol7","Student Art & Handmade","student-art-handmade"),
]
# (key, cat, title, short, price, mrp, tags, desc, colours)
P = [
 ("couple-tshirt",1,"Couple T-Shirts Set of 2 - Custom Name Printed Matching Tees","Matching couple tees",799,1299,["couple t-shirts","matching couple tees","valentines day gift","custom printed t-shirt","gift for boyfriend girlfriend"],"Set of 2 matching cotton t-shirts with your names or a photo printed. Pick sizes for both. A popular Valentine's Day and anniversary gift.",("#ff6b81","#c0392b")),
 ("oversized-tee",1,"Oversized Graphic T-Shirt for Men and Women - Streetwear Drop Shoulder Tee","Oversized graphic tee",599,999,["oversized t-shirt","graphic tee","streetwear india","drop shoulder tshirt","unisex t-shirt"],"Relaxed-fit drop shoulder cotton tee with a bold graphic print. Unisex sizing.",("#2d3436","#636e72")),
 ("photo-mug",2,"Personalised Photo Coffee Mug 325ml - Custom Picture Printed Ceramic Mug","Photo coffee mug",299,499,["personalised mug","photo mug","custom coffee mug","birthday gift","gift for mom dad"],"Ceramic 325 ml mug with your photo and message printed on it. Dishwasher-safe print.",("#74b9ff","#0984e3")),
 ("magic-mug",2,"Custom Name Magic Colour Changing Mug - Heat Sensitive Photo Mug","Magic mug",349,549,["magic mug","colour changing mug","heat sensitive mug","custom name mug","anniversary gift"],"Black mug that reveals your photo or name when hot liquid is poured in.",("#2d3436","#fdcb6e")),
 ("gift-hamper",3,"Valentine's Day Gift Hamper for Her and Him - Personalised Combo Box","Valentine's gift hamper",899,1499,["gift hamper","valentines day gift","gift combo","personalised gift box","gift for girlfriend"],"Gift box with a personalised mug, keychain and greeting card. Contents can be customised on order.",("#fd79a8","#e84393")),
 ("name-keychain",3,"Personalised Name Keychain - Custom Photo and Name Acrylic Key Ring","Name keychain",199,349,["name keychain","photo keychain","personalised keychain","return gift","custom acrylic keychain"],"Acrylic keychain printed with a name or photo. Good as a return gift or party favour.",("#55efc4","#00b894")),
 ("phone-case",4,"Custom Photo Phone Case - Personalised Back Cover for All Mobile Models","Custom phone case",349,599,["custom phone case","photo phone cover","personalised mobile cover","printed back cover","phone case india"],"Hard back cover printed with your photo or design. Tell us your phone model when ordering.",("#a29bfe","#6c5ce7")),
 ("phone-stand",4,"Foldable Mobile Phone Holder Stand for Desk - Adjustable Tablet Stand","Phone holder stand",249,449,["phone holder","mobile stand","desk phone stand","tablet stand","work from home accessories"],"Foldable, adjustable desk stand for phones and small tablets. Fits in a pocket.",("#81ecec","#00cec9")),
 ("photo-lamp",5,"Custom Photo LED Lamp - Personalised Name Night Lamp with Warm Light","Photo LED lamp",799,1299,["custom photo lamp","led night lamp","name lamp","personalised lamp","anniversary gift"],"Acrylic LED lamp engraved with your photo or name. USB powered, warm light.",("#ffeaa7","#fdcb6e")),
 ("photo-cushion",5,"Personalised Cushion with Photo and Cover - Custom Printed Pillow","Photo cushion",449,699,["personalised cushion","photo pillow","custom cushion cover","home decor gift","gift for mom"],"Soft cushion with your photo printed on the cover. Filler included.",("#fab1a0","#e17055")),
 ("pendant",6,"Minimalist Gold Plated Pendant Necklace for Women - Anti Tarnish Chain","Gold plated pendant",299,599,["gold plated necklace","minimalist pendant","artificial jewellery","anti tarnish jewellery","necklace for women"],"Light gold-plated pendant on a thin chain. Daily wear and gifting.",("#f9ca24","#f0932b")),
 ("initial-bracelet",6,"Personalised Initial Letter Bracelet - Custom Name Charm Bracelet","Initial charm bracelet",249,449,["initial bracelet","name bracelet","charm bracelet","personalised jewellery","friendship day gift"],"Adjustable bracelet with the initial letter of your choice.",("#dfe6e9","#b2bec3")),
 ("pencil-sketch",7,"Hand Drawn Pencil Sketch Portrait from Photo A4 - Custom Portrait by Artist","Pencil sketch portrait",699,999,["pencil sketch portrait","portrait from photo","hand drawn portrait","custom art gift","student artist"],"A4 pencil portrait drawn by hand from your photo by a young artist. Made to order in about a week.",("#b2bec3","#2d3436")),
 ("bookmarks",7,"Handmade Watercolour Bookmarks Set of 5 - Hand Painted Book Lovers Gift","Watercolour bookmarks",149,249,["handmade bookmarks","watercolour bookmarks","book lover gift","hand painted","student made"],"Set of 5 bookmarks hand painted in watercolour. Each set is slightly different.",("#74b9ff","#55efc4")),
]
def esc(s): return s.replace("'","''")
out=[]
for cid,t,h in CATS:
    out.append(f"insert into \"ProductCollection\"(id,title,handle) values ('{cid}','{esc(t)}','{h}') on conflict do nothing;")
tags=sorted({t for p in P for t in p[6]})
for i,t in enumerate(tags):
    out.append(f"insert into \"ProductTag\"(id,value) values ('seedtag{i}','{esc(t)}') on conflict do nothing;")
for i,(k,c,title,short,price,mrp,tg,desc,col) in enumerate(P,1):
    pid=f"seedprod{i:02d}"; vid=f"seedvar{i:02d}"; mid=f"seedmon{i:02d}"; iid=f"seedimg{i:02d}"
    d=json.dumps([{"type":"paragraph","children":[{"text":desc}]}])
    out.append(f"insert into \"Product\"(id,title,handle,subtitle,description,status,\"tagLabel\") values ('{pid}','{esc(title)}','{k}-seed','{esc(short)}','{esc(d)}'::jsonb,'draft','') on conflict do nothing;")
    out.append(f"insert into \"ProductVariant\"(id,title,sku,\"inventoryQuantity\",\"allowBackorder\",\"manageInventory\",product) values ('{vid}','Default','SEED-{i:02d}',100,true,false,'{pid}') on conflict do nothing;")
    out.append(f"insert into \"MoneyAmount\"(id,amount,\"compareAmount\",\"productVariant\",region,currency) values ('{mid}',{price*100},{mrp*100},'{vid}',(select id from \"Region\" where code='in' limit 1),(select id from \"Currency\" where code='inr' limit 1)) on conflict do nothing;")
    out.append(f"insert into \"ProductImage\"(id,\"imagePath\",\"altText\",\"order\") values ('{iid}','/images/seed/{k}.jpg','{esc(title)}',0) on conflict do nothing;")
    out.append(f"insert into \"_Product_productImages\"(\"A\",\"B\") values ('{pid}','{iid}') on conflict do nothing;")
    out.append(f"insert into \"_Product_productCollections\"(\"A\",\"B\") values ('{pid}','{CATS[c-1][0]}') on conflict do nothing;")
    for t in tg:
        out.append(f"insert into \"_Product_productTags\"(\"A\",\"B\") select '{pid}',id from \"ProductTag\" where value='{esc(t)}' on conflict do nothing;")
open('scripts/seed/catalog.sql','w').write("\n".join(out)+"\n")
json.dump([(p[0],p[3],p[4],p[5],p[8]) for p in P],open('scripts/seed/images.json','w'))
print(len(out),"statements")
