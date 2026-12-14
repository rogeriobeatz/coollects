import {z} from 'zod'

export const collectibleDetailsSchema=z.object({
 manufacturer:z.string().max(80).nullish().transform(value=>value??''),
 series:z.string().max(90).nullish().transform(value=>value??''),
 seriesNumber:z.string().max(25).nullish().transform(value=>value??''),
 collectionNumber:z.string().max(25).nullish().transform(value=>value??''),
 year:z.union([z.number().int().min(1900).max(2100),z.null()]).optional().default(null),
 scale:z.string().max(25).nullish().transform(value=>value??''),
 color:z.string().max(50).nullish().transform(value=>value??''),
 condition:z.string().max(50).nullish().transform(value=>value??'')
})
