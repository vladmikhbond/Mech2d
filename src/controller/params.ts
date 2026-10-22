const infoParams = (document.getElementById("infoParams") as HTMLInputElement)!;
const ballParams = (document.getElementById("ballParams") as HTMLInputElement)!;
const linkParams = (document.getElementById("linkParams") as HTMLInputElement)!;

export function getInfoParams()
{
    try {
        return (new Function("", 
            `return {${infoParams.value}};`
        ))();
    } catch {
        return errMesage("Grammar error", infoParams);
    }
}

export function getBallParams()
{
    try {
        return (new Function("", 
            `return {${ballParams.value}};`
        ))();
    } catch {
        return errMesage("Grammar error", ballParams);
    }
}

export function getLinkParams()
{
    try {
        return (new Function("", 
            `return {${linkParams.value}};`
        ))();
    } catch {
        return errMesage("Grammar error", linkParams);
    }}


function errMesage(mes: string, el: HTMLInputElement) {
    alert (mes);
    el.style.backgroundColor = "pink";
    return null;
}
