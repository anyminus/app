import {t as trUi} from '../../../i18n.mjs';
import {DndContext,closestCenter,PointerSensor,useSensor,useSensors,type DragEndEvent} from '@dnd-kit/core';
import {SortableContext,useSortable,verticalListSortingStrategy} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {GripVertical} from 'lucide-react';
import type {ReactNode} from 'react';
type Props={ids:string[];renderItem:(id:string)=>ReactNode;onMove:(from:string,to:string)=>void;itemLabel?:(id:string)=>string;label?:string;disabled?:boolean};
function SortableRow({id,children,onArrow,itemLabel,disabled}:{id:string;children:ReactNode;onArrow:(direction:number)=>void;itemLabel?:(id:string)=>string;disabled?:boolean}){
 const {attributes,listeners,setNodeRef,setActivatorNodeRef,transform,transition,isDragging}=useSortable({id,disabled});
 const title=itemLabel?.(id)??id;
 return <div ref={setNodeRef} data-sortable-id={id} className={'sortable-track'+(isDragging?' dragging':'')} style={{transform:CSS.Transform.toString(transform),transition}}>
 <button type="button" ref={setActivatorNodeRef} className="drag-handle" disabled={disabled} {...attributes} {...listeners} onKeyDown={e=>{if(!disabled&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();onArrow(e.key==='ArrowUp'?-1:1)}}} aria-label={trUi('Переместить ')+title} title={trUi("Перетащите или используйте стрелки вверх и вниз")}><GripVertical size={22}/></button>
 <div className="sortable-content">{children}</div></div>;
}
export function SortableTrackList({ids,renderItem,onMove,itemLabel,label=trUi('Изменение порядка песен'),disabled=false}:Props){
 const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:5}}));
 function end({active,over}:DragEndEvent){if(!disabled&&over&&active.id!==over.id)onMove(String(active.id),String(over.id));}
 return <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end} accessibility={{screenReaderInstructions:{draggable:trUi('Используйте стрелки вверх и вниз на ручке для изменения порядка.')}}}><SortableContext items={ids} strategy={verticalListSortingStrategy}><div className="sortable-list" aria-label={label}>{ids.map((id,i)=><SortableRow key={id} id={id} itemLabel={itemLabel} disabled={disabled} onArrow={direction=>{const target=ids[i+direction];if(target)onMove(id,target)}}>{renderItem(id)}</SortableRow>)}</div></SortableContext></DndContext>
}
