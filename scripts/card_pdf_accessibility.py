"""Reading structure for the controlled Bookwormcard worksheet generator.

This supplies real marked text, form objects and a parent tree. It makes no
PDF/UA or assistive-technology certification claim.
"""
from reportlab.pdfgen import canvas
from pypdf.generic import (
    ArrayObject, BooleanObject, DictionaryObject, NameObject, NumberObject,
    TextStringObject,
)


class TaggedCardCanvas(canvas.Canvas):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,**kwargs)
        self.reading_order={}
        self.text_role='P'
        self.artifact_text=False

    def drawString(self,x,y,text,*args,**kwargs):
        page=self.getPageNumber()-1
        items=self.reading_order.setdefault(page,[])
        if self.artifact_text:
            self._code.append('/Artifact BMC')
        else:
            mcid=sum(item['kind']=='text' for item in items)
            items.append({'kind':'text','mcid':mcid,'role':self.text_role,'text':str(text)})
            self._code.append(f'/{self.text_role} <</MCID {mcid}>> BDC')
        super().drawString(x,y,text,*args,**kwargs)
        self._code.append('EMC')

    def response(self,name):
        self.reading_order.setdefault(self.getPageNumber()-1,[]).append({'kind':'form','name':name})

    def _artifact_shape(self,method,*args,**kwargs):
        self._code.append('/Artifact BMC')
        result=method(*args,**kwargs)
        self._code.append('EMC')
        return result

    def rect(self,*args,**kwargs):
        return self._artifact_shape(super().rect,*args,**kwargs)

    def line(self,*args,**kwargs):
        return self._artifact_shape(super().line,*args,**kwargs)

    def circle(self,*args,**kwargs):
        return self._artifact_shape(super().circle,*args,**kwargs)


def finish_accessibility(writer,reading_order):
    def ref(value):
        return writer._add_object(value)

    root=writer.root_object
    root[NameObject('/Lang')]=TextStringObject('en')
    root[NameObject('/MarkInfo')]=DictionaryObject({NameObject('/Marked'):BooleanObject(True)})
    root[NameObject('/ViewerPreferences')]=DictionaryObject({NameObject('/DisplayDocTitle'):BooleanObject(True)})
    structure=DictionaryObject({NameObject('/Type'):NameObject('/StructTreeRoot')})
    structure_ref=ref(structure)
    document=DictionaryObject({NameObject('/Type'):NameObject('/StructElem'),NameObject('/S'):NameObject('/Document'),NameObject('/P'):structure_ref})
    document_ref=ref(document)
    sections=ArrayObject()
    parents={}
    next_key=len(writer.pages)
    for page_index,page in enumerate(writer.pages):
        page_ref=page.indirect_reference
        page[NameObject('/StructParents')]=NumberObject(page_index)
        page[NameObject('/Tabs')]=NameObject('/S')
        section=DictionaryObject({NameObject('/Type'):NameObject('/StructElem'),NameObject('/S'):NameObject('/Sect'),NameObject('/P'):document_ref,NameObject('/Pg'):page_ref})
        section_ref=ref(section)
        sections.append(section_ref)
        children=ArrayObject()
        marks=ArrayObject()
        widgets={str(a.get_object().get('/T')):a for a in page.get('/Annots',[]) if a.get_object().get('/Subtype')=='/Widget'}
        for item in reading_order.get(page_index,[]):
            element=DictionaryObject({NameObject('/Type'):NameObject('/StructElem'),NameObject('/P'):section_ref,NameObject('/Pg'):page_ref})
            if item['kind']=='text':
                element[NameObject('/S')]=NameObject('/'+item['role'])
                element[NameObject('/K')]=NumberObject(item['mcid'])
                element_ref=ref(element)
                assert item['mcid']==len(marks)
                marks.append(element_ref)
            else:
                widget_ref=widgets[item['name']]
                widget=widget_ref.get_object()
                element[NameObject('/S')]=NameObject('/Form')
                element[NameObject('/Alt')]=TextStringObject(str(widget.get('/TU',item['name'])))
                element[NameObject('/K')]=DictionaryObject({NameObject('/Type'):NameObject('/OBJR'),NameObject('/Obj'):widget_ref,NameObject('/Pg'):page_ref})
                element_ref=ref(element)
                widget[NameObject('/StructParent')]=NumberObject(next_key)
                parents[next_key]=element_ref
                next_key+=1
            children.append(element_ref)
        # Public URI annotations follow their visible URL in these worksheets.
        for annotation_ref in page.get('/Annots',[]):
            annotation=annotation_ref.get_object()
            if annotation.get('/Subtype')!='/Link':continue
            link=DictionaryObject({NameObject('/Type'):NameObject('/StructElem'),NameObject('/S'):NameObject('/Link'),NameObject('/P'):section_ref,NameObject('/Pg'):page_ref,NameObject('/Alt'):TextStringObject(str(annotation.get('/A',{}).get('/URI','Open character card'))),NameObject('/K'):DictionaryObject({NameObject('/Type'):NameObject('/OBJR'),NameObject('/Obj'):annotation_ref,NameObject('/Pg'):page_ref})})
            link_ref=ref(link)
            children.append(link_ref)
            annotation[NameObject('/StructParent')]=NumberObject(next_key)
            parents[next_key]=link_ref
            next_key+=1
        section[NameObject('/K')]=children
        parents[page_index]=marks
    document[NameObject('/K')]=sections
    nums=ArrayObject()
    for key,value in sorted(parents.items()):nums.extend([NumberObject(key),value])
    structure[NameObject('/K')]=ArrayObject([document_ref])
    structure[NameObject('/ParentTree')]=ref(DictionaryObject({NameObject('/Nums'):nums}))
    structure[NameObject('/ParentTreeNextKey')]=NumberObject(next_key)
    root[NameObject('/StructTreeRoot')]=structure_ref
